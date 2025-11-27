import sqlite3 from "sqlite3";
import { open } from "sqlite";

async function migrate() {
  const db = await open({
    filename: "wifi.db",
    driver: sqlite3.Database
  });


  await db.exec(`
    DROP TABLE IF EXISTS requests;
    
    CREATE TABLE requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      deviceName TEXT,
      userEmail TEXT,
      generatedPassword TEXT,
      status TEXT,
      createdAt TEXT,
      connectedAt TEXT
    );
  `);

  console.log("✅ Database migrated successfully!");
  await db.close();
}

migrate();