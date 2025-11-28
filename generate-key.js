import crypto from 'crypto';

console.log("\n🔐 Generating AES-256 Encryption Key...\n");

// Generate a secure random 32-byte (256-bit) key
const key = crypto.randomBytes(32).toString('hex');

console.log("✅ Your encryption key has been generated!");
console.log("\n📋 Copy this key to your .env file:\n");
console.log("─────────────────────────────────────────────────────────────────");
console.log(`ENCRYPTION_KEY=${key}`);
console.log("─────────────────────────────────────────────────────────────────");

console.log("\n⚠️  IMPORTANT:");
console.log("   • Keep this key SECRET");
console.log("   • DO NOT commit it to Git");
console.log("   • DO NOT share it with anyone");
console.log("   • Store it safely in your .env file");
console.log("   • If you lose this key, encrypted data cannot be recovered\n");

// Additional validation
console.log("🔍 Key Details:");
console.log(`   • Length: ${key.length} characters (64 hex chars = 32 bytes)`);
console.log(`   • Algorithm: AES-256-CBC`);
console.log(`   • Entropy: ${crypto.randomBytes(32).length * 8} bits\n`);