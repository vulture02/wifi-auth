import sqlite3 from "sqlite3";
import { open } from "sqlite";

async function fixDatabase() {
  console.log("🔧 Fixing database schema...\n");
  
  const db = await open({
    filename: "wifi.db",
    driver: sqlite3.Database
  });

  try {
    // Check if the old column exists
    const tableInfo = await db.all("PRAGMA table_info(requests)");
    const hasOldColumn = tableInfo.some(col => col.name === 'generatedPassword');
    const hasNewColumn = tableInfo.some(col => col.name === 'encryptedPassword');

    console.log("📊 Current schema:");
    tableInfo.forEach(col => console.log(`   - ${col.name} (${col.type})`));
    console.log();

    if (hasNewColumn) {
      console.log("✅ Database already has 'encryptedPassword' column!");
      console.log("   No changes needed.\n");
    } else if (hasOldColumn) {
      console.log("🔄 Migrating from 'generatedPassword' to 'encryptedPassword'...\n");
      
      // Create new table with correct schema
      await db.exec(`
        -- Create temporary table with new schema
        CREATE TABLE requests_new (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          deviceName TEXT,
          userEmail TEXT,
          encryptedPassword TEXT,
          status TEXT,
          createdAt TEXT,
          connectedAt TEXT
        );

        -- Copy data (generatedPassword will be NULL in new table)
        INSERT INTO requests_new (id, deviceName, userEmail, status, createdAt, connectedAt)
        SELECT id, deviceName, userEmail, status, createdAt, connectedAt
        FROM requests;

        -- Drop old table
        DROP TABLE requests;

        -- Rename new table
        ALTER TABLE requests_new RENAME TO requests;
      `);

      console.log("✅ Schema updated successfully!");
      console.log("⚠️  Note: Existing passwords were cleared (they need to be regenerated)\n");
    } else {
      console.log("🆕 Creating fresh database with correct schema...\n");
      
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

      console.log("✅ Fresh database created!\n");
    }

    // Show final schema
    const finalSchema = await db.all("PRAGMA table_info(requests)");
    console.log("📋 Final schema:");
    finalSchema.forEach(col => console.log(`   - ${col.name} (${col.type})`));
    console.log("\n✨ Database is ready to use with encryption!");

  } catch (error) {
    console.error("❌ Error:", error.message);
  } finally {
    await db.close();
  }
}

fixDatabase();