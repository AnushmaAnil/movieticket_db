const express = require("express");
const cors = require("cors");
const bodyParser = require("body-parser");
const mysql = require("mysql2");
const bcrypt = require("bcryptjs");

const app = express();
app.use(cors());
app.use(bodyParser.json());

// --- configure your DB credentials here ---
const db = mysql.createPool({
  host: "localhost",
  user: "root",
  password: "",
  database: "movieticketdb",
  connectionLimit: 10
});

// Simple helper for queries
function query(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.query(sql, params, (err, results) => {
      if (err) return reject(err);
      resolve(results);
    });
  });
}

// -------- Routes --------

// Register
app.post("/api/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) return res.status(400).json({ message: "Missing fields" });
    const exists = await query("SELECT user_id FROM users WHERE email = ?", [email]);
    if (exists.length) return res.status(400).json({ message: "Email already registered" });
    const hash = await bcrypt.hash(password, 10);
    await query("INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, 'user')", [name, email, hash]);
    res.json({ message: "Registered" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

// Login
app.post("/api/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const rows = await query("SELECT user_id, name, email, password, role FROM users WHERE email = ?", [email]);
    if (!rows.length) return res.status(401).json({ message: "Invalid credentials" });
    const user = rows[0];
    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(401).json({ message: "Invalid credentials" });
    delete user.password;
    res.json({ message: "Login successful", user });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

// Get all movies with showtimes
app.get("/api/movies-showtimes", async (req, res) => {
  try {
    const movies = await query("SELECT * FROM movies");
    const moviesWithShowtimes = await Promise.all(
      movies.map(async (m) => {
        const showtimes = await query("SELECT * FROM showtimes WHERE movie_id = ?", [m.movie_id]);
        return { ...m, showtimes };
      })
    );
    res.json(moviesWithShowtimes);
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
});

// Get movies only
app.get("/api/movies", async (req, res) => {
  try {
    const movies = await query("SELECT * FROM movies");
    res.json(movies);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

// --- NEW: Get a single showtime by ID ---
app.get("/api/showtimes/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const showtime = await query("SELECT * FROM showtimes WHERE showtime_id = ?", [id]);
    if (showtime.length === 0) return res.status(404).json({ message: "Showtime not found" });

    // Get the movie for this showtime
    const movie = await query("SELECT * FROM movies WHERE movie_id = ?", [showtime[0].movie_id]);
    
    res.json({ ...showtime[0], movie: movie[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

// Get seats for a showtime
app.get("/api/seats/:showtimeId", async (req, res) => {
  try {
    const { showtimeId } = req.params;
    const seats = await query("SELECT * FROM seats WHERE showtime_id = ? ORDER BY seat_id", [showtimeId]);
    res.json(seats);
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
});

// --- UPDATED: Book multiple seats ---
app.post("/api/book", async (req, res) => {
  try {
    const { user_id, showtime_id, seat_ids } = req.body;
    if (!user_id || !showtime_id || !seat_ids || seat_ids.length === 0)
      return res.status(400).json({ message: "Missing booking data" });

    // Check availability for all seats
    for (const seat_id of seat_ids) {
      const seat = await query("SELECT status FROM seats WHERE seat_id = ? AND showtime_id = ?", [seat_id, showtime_id]);
      if (!seat.length) return res.status(404).json({ message: `Seat ${seat_id} not found` });
      if (seat[0].status === "booked") return res.status(400).json({ message: `Seat ${seat_id} already booked` });
    }

    // Book seats
    for (const seat_id of seat_ids) {
      await query("UPDATE seats SET status = 'booked' WHERE seat_id = ?", [seat_id]);
      await query(
        "INSERT INTO bookings (user_id, showtime_id, seat_id, status) VALUES (?, ?, ?, 'active')",
        [user_id, showtime_id, seat_id]
      );
    }

    res.json({ message: "Seats booked successfully" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

// Get bookings for a user
app.get("/api/bookings/:userId", async (req, res) => {
  try {
    const { userId } = req.params;
    const bookings = await query(
      `SELECT b.booking_id, b.booking_time, b.status, m.title, s.date, s.time, s.hall, seats.seat_number
       FROM bookings b
       JOIN showtimes s ON b.showtime_id = s.showtime_id
       JOIN movies m ON s.movie_id = m.movie_id
       JOIN seats ON seats.seat_id = b.seat_id
       WHERE b.user_id = ? ORDER BY b.booking_time DESC`, [userId]
    );
    res.json(bookings);
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
});

// Get ticket by booking ID
app.get('/api/ticket/:bookingId', (req, res) => {
  const { bookingId } = req.params;
  const sql = `
    SELECT b.booking_id, b.booking_time, b.status, 
           u.name, u.email, m.title, s.date, s.time, st.seat_number
    FROM bookings b
    JOIN users u ON b.user_id = u.user_id
    JOIN showtimes s ON b.showtime_id = s.showtime_id
    JOIN movies m ON s.movie_id = m.movie_id
    JOIN seats st ON b.seat_id = st.seat_id
    WHERE b.booking_id = ?
  `;
  db.query(sql, [bookingId], (err, results) => {
    if (err) return res.status(500).json({ error: 'Server error' });
    if (results.length === 0) return res.status(404).json({ error: 'Booking not found' });
    res.json(results[0]);
  });
});

// Cancel booking
app.post("/api/cancel", async (req, res) => {
  try {
    const { booking_id } = req.body;
    if (!booking_id) return res.status(400).json({ message: "Missing booking id" });
    const rows = await query("SELECT seat_id FROM bookings WHERE booking_id = ? AND status = 'active'", [booking_id]);
    if (!rows.length) return res.status(404).json({ message: "Active booking not found" });
    const seat_id = rows[0].seat_id;
    await query("UPDATE bookings SET status = 'cancelled' WHERE booking_id = ?", [booking_id]);
    await query("UPDATE seats SET status = 'available' WHERE seat_id = ?", [seat_id]);
    res.json({ message: "Booking cancelled" });
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
});

// Root route
app.get("/", (req, res) => {
  res.send("🎬 Movie Ticket Booking API is running. Use /api/... endpoints");
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
