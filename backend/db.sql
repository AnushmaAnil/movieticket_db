-- SQL script to create database and seed data
CREATE DATABASE IF NOT EXISTS movieticketdb;
USE movieticketdb;

DROP TABLE IF EXISTS bookings;
DROP TABLE IF EXISTS seats;
DROP TABLE IF EXISTS showtimes;
DROP TABLE IF EXISTS movies;
DROP TABLE IF EXISTS users;

CREATE TABLE users (
  user_id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100),
  email VARCHAR(100) UNIQUE,
  password VARCHAR(255),
  role ENUM('user','admin') DEFAULT 'user'
);

CREATE TABLE movies (
  movie_id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(200),
  genre VARCHAR(50),
  duration VARCHAR(50),
  language VARCHAR(50),
  poster_url VARCHAR(255)
);

CREATE TABLE showtimes (
  showtime_id INT AUTO_INCREMENT PRIMARY KEY,
  movie_id INT,
  date DATE,
  time VARCHAR(20),
  hall VARCHAR(50),
  FOREIGN KEY (movie_id) REFERENCES movies(movie_id) ON DELETE CASCADE
);

CREATE TABLE seats (
  seat_id INT AUTO_INCREMENT PRIMARY KEY,
  showtime_id INT,
  seat_number VARCHAR(10),
  status ENUM('available','booked') DEFAULT 'available',
  FOREIGN KEY (showtime_id) REFERENCES showtimes(showtime_id) ON DELETE CASCADE
);

CREATE TABLE bookings (
  booking_id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT,
  showtime_id INT,
  seat_id INT,
  booking_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  status ENUM('active','cancelled') DEFAULT 'active',
  FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
  FOREIGN KEY (showtime_id) REFERENCES showtimes(showtime_id) ON DELETE CASCADE,
  FOREIGN KEY (seat_id) REFERENCES seats(seat_id) ON DELETE CASCADE
);

-- Seed a test user (password: password123)
INSERT INTO users (name, email, password, role) VALUES ('Test User', 'test@example.com', '$2a$10$XXXXXXXXXXXXXXXXXXXXXXXXXXXXXX', 'user');

-- Insert movies
INSERT INTO movies (title, genre, duration, language, poster_url) VALUES
('Hridayapoorvam', 'Family', '148 min', 'Malayalam', ''),
('Lokah Chapter 1:Chandra', 'Fantasy/Adventure', '136 min', 'Malayalam', ''),
('Mirage', 'Mystery', '168 min', 'Malayalam', '');

-- Insert showtimes
INSERT INTO showtimes (movie_id, date, time, hall) VALUES
(5, '2025-09-21', '18:00', 'Hall 1'),
(6, '2025-09-21', '21:00', 'Hall 2'),
(7, '2025-09-21', '19:00', 'Hall 1'),
(8, '2025-09-21', '20:00', 'Hall 3');

-- Insert seats: for each showtime create 30 seats A1-A10, B1-B10, C1-C10
INSERT INTO seats (showtime_id, seat_number)
SELECT s.showtime_id, CONCAT(row.seat_row, row.n)
FROM showtimes s
JOIN (
  SELECT 'A' seat_row, 1 n UNION SELECT 'A',2 UNION SELECT 'A',3 UNION SELECT 'A',4 UNION SELECT 'A',5 UNION SELECT 'A',6 UNION SELECT 'A',7 UNION SELECT 'A',8 UNION SELECT 'A',9 UNION SELECT 'A',10
  UNION
  SELECT 'B',1 UNION SELECT 'B',2 UNION SELECT 'B',3 UNION SELECT 'B',4 UNION SELECT 'B',5 UNION SELECT 'B',6 UNION SELECT 'B',7 UNION SELECT 'B',8 UNION SELECT 'B',9 UNION SELECT 'B',10
  UNION
  SELECT 'C',1 UNION SELECT 'C',2 UNION SELECT 'C',3 UNION SELECT 'C',4 UNION SELECT 'C',5 UNION SELECT 'C',6 UNION SELECT 'C',7 UNION SELECT 'C',8 UNION SELECT 'C',9 UNION SELECT 'C',10
) row;