import sqlite3 from "sqlite3";
import { open } from "sqlite";

async function migrate() {
  const db = await open({
    filename: "wifi.db",
    driver: sqlite3.Database
  });

  console.log("🔄 Starting database migration...");

  await db.exec(`
    DROP TABLE IF EXISTS requests;
    
    CREATE TABLE requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      deviceName TEXT,
      userEmail TEXT,
      encryptedPassword TEXT,
      status TEXT,
      createdAt TEXT,
      connectedAt TEXT
    );
  `);

  console.log("✅ Database migrated successfully!");
  console.log("📝 New schema:");
  console.log("   - encryptedPassword: Stores AES-256-CBC encrypted passwords");
  console.log("   - Passwords are encrypted before storage and decrypted when needed");
  
  await db.close();
}

migrate().catch(err => {
  console.error("❌ Migration failed:", err);
  process.exit(1);
});