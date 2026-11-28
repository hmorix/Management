#!/usr/bin/env node
/**
 * Supabase Hub Setup Script
 * Generates secure keys and creates the .env file
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const jwtSecret = crypto.randomBytes(48).toString('hex');
const encryptionKey = crypto.randomBytes(48).toString('hex');

const envContent = `PORT=3001
JWT_SECRET=${jwtSecret}
ENCRYPTION_KEY=${encryptionKey}
CLIENT_URL=http://localhost:5173
NODE_ENV=development
`;

const envPath = path.join(__dirname, 'server', '.env');
fs.writeFileSync(envPath, envContent);

console.log('✅ Generated secure .env file for server/');
console.log('✅ JWT_SECRET and ENCRYPTION_KEY generated with crypto.randomBytes(48)');
console.log('\nDefault admin credentials:');
console.log('  Email: admin@supabase-hub.local');
console.log('  Password: Admin@123456');
console.log('\n⚠️  CHANGE THE DEFAULT PASSWORD IMMEDIATELY AFTER FIRST LOGIN!');
console.log('\nTo start the app:');
console.log('  npm run install:all');
console.log('  npm run dev');
