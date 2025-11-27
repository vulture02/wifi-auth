import express from "express";
import nodemailer from "nodemailer";
import sqlite3 from "sqlite3";
import cors from "cors";
import dotenv from "dotenv";
import { open } from "sqlite";
import crypto from "crypto";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

// ------------------ DATABASE INIT ------------------
let db;
async function initDB() {
  db = await open({
    filename: "wifi.db",
    driver: sqlite3.Database
  });

  await db.exec(`
    CREATE TABLE IF NOT EXISTS requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      deviceName TEXT,
      userEmail TEXT,
      generatedPassword TEXT,
      status TEXT,
      createdAt TEXT,
      connectedAt TEXT
    );
  `);
}
initDB();

// ------------------ EMAIL TRANSPORT ------------------
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.OWNER_EMAIL,
    pass: process.env.OWNER_APP_PASSWORD
  }
});

// ------------------ HELPER: GENERATE RANDOM PASSWORD ------------------
function generatePassword() {
  return crypto.randomBytes(4).toString('hex').toUpperCase(); // 8 char password
}

// ------------------ API 1: USER SENDS INITIAL REQUEST ------------------
app.post("/api/request", async (req, res) => {
  const { deviceName, userEmail } = req.body;

  if (!deviceName || !userEmail) {
    return res.status(400).json({ message: "Device name and email are required" });
  }

  await db.run(
    "INSERT INTO requests (deviceName, userEmail, status, createdAt) VALUES (?, ?, ?, datetime('now'))",
    [deviceName, userEmail, "pending_approval"]
  );

  res.json({ message: "Request sent to admin. Please wait for approval and password." });
});

// ------------------ API 2: ADMIN APPROVES & GENERATES PASSWORD ------------------
app.post("/api/admin/approve/:id", async (req, res) => {
  const id = req.params.id;
  
  const request = await db.get("SELECT * FROM requests WHERE id = ?", [id]);
  
  if (!request) {
    return res.json({ success: false, message: "Request not found" });
  }

  // Generate random password
  const password = generatePassword();

  // Update database with password and status
  await db.run(
    "UPDATE requests SET generatedPassword = ?, status = 'password_sent' WHERE id = ?",
    [password, id]
  );

  // Send password to user via email
  await transporter.sendMail({
    from: process.env.OWNER_EMAIL,
    to: request.userEmail,
    subject: "Wi-Fi Access Approved - Your Password",
    html: `
      <h2>Wi-Fi Access Approved!</h2>
      <p>Hello,</p>
      <p>Your Wi-Fi access request has been approved.</p>
      <p>Device Name: <b>${request.deviceName}</b></p>
      <p>Your password is:</p>
      <h1 style="color: #4CAF50; font-family: monospace;">${password}</h1>
      <p>Please use this password to connect to Wi-Fi.</p>
      <p><small>Note: A new password will be generated each time you request access.</small></p>
    `
  });

  res.json({ success: true, message: "Password sent to user", password });
});

// ------------------ API 3: ADMIN DENIES REQUEST ------------------
app.post("/api/admin/deny/:id", async (req, res) => {
  const id = req.params.id;
  
  const request = await db.get("SELECT * FROM requests WHERE id = ?", [id]);
  
  if (!request) {
    return res.json({ success: false, message: "Request not found" });
  }

  // Delete the request (denied requests are removed)
  await db.run("DELETE FROM requests WHERE id = ?", [id]);

  // Notify user
  await transporter.sendMail({
    from: process.env.OWNER_EMAIL,
    to: request.userEmail,
    subject: "Wi-Fi Access Denied",
    html: `
      <h2>Wi-Fi Access Request Denied</h2>
      <p>Hello,</p>
      <p>Your Wi-Fi access request for device <b>${request.deviceName}</b> has been denied by the administrator.</p>
    `
  });

  res.json({ success: true, message: "Request denied and removed" });
});

// ------------------ API 4: USER CONNECTS WITH PASSWORD ------------------
app.post("/api/connect", async (req, res) => {
  const { deviceName, userEmail, password } = req.body;

  if (!deviceName || !userEmail || !password) {
    return res.status(400).json({ message: "All fields are required" });
  }

  // Find matching request with password
  const request = await db.get(
    "SELECT * FROM requests WHERE deviceName = ? AND userEmail = ? AND generatedPassword = ? AND status = 'password_sent'",
    [deviceName, userEmail, password]
  );

  if (!request) {
    return res.status(401).json({ message: "Invalid credentials or password not generated yet" });
  }

  // Update status to waiting for connection approval
  await db.run(
    "UPDATE requests SET status = 'waiting_connection' WHERE id = ?",
    [request.id]
  );

  res.json({ message: "Password verified! Waiting for admin to allow connection." });
});

// ------------------ API 5: ADMIN ALLOWS CONNECTION (USER GOES ONLINE) ------------------
app.post("/api/admin/connect/:id", async (req, res) => {
  const id = req.params.id;
  
  const request = await db.get("SELECT * FROM requests WHERE id = ?", [id]);
  
  if (!request) {
    return res.json({ success: false, message: "Request not found" });
  }

  // Update status to connected (active)
  await db.run(
    "UPDATE requests SET status = 'connected', connectedAt = datetime('now') WHERE id = ?",
    [id]
  );

  // Notify user
  await transporter.sendMail({
    from: process.env.OWNER_EMAIL,
    to: request.userEmail,
    subject: "Connected to Wi-Fi ✅",
    html: `
      <h2>You are now connected!</h2>
      <p>Device: <b>${request.deviceName}</b></p>
      <p>You are now connected to the Wi-Fi network.</p>
    `
  });

  res.json({ success: true, message: "User connected to Wi-Fi" });
});

// ------------------ API 6: ADMIN DISCONNECTS USER ------------------
app.post("/api/admin/disconnect/:id", async (req, res) => {
  const id = req.params.id;
  
  const request = await db.get("SELECT * FROM requests WHERE id = ?", [id]);
  
  if (!request) {
    return res.json({ success: false, message: "Request not found" });
  }

  // Delete from table (disconnected users are removed)
  await db.run("DELETE FROM requests WHERE id = ?", [id]);

  // Notify user
  await transporter.sendMail({
    from: process.env.OWNER_EMAIL,
    to: request.userEmail,
    subject: "Disconnected from Wi-Fi",
    html: `
      <h2>You have been disconnected</h2>
      <p>Device: <b>${request.deviceName}</b></p>
      <p>You have been disconnected from the Wi-Fi network.</p>
      <p>You can request access again if needed.</p>
    `
  });

  res.json({ success: true, message: "User disconnected and removed" });
});

// ------------------ API 7: GET ALL REQUESTS FOR ADMIN PANEL ------------------
app.get("/api/requests", async (req, res) => {
  const rows = await db.all("SELECT * FROM requests ORDER BY createdAt DESC");
  res.json(rows);
});

// ------------------ START SERVER ------------------
app.listen(4000, () => console.log("Server running at http://localhost:4000"));