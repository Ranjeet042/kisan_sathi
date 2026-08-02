// Quick script to check existing users in the database

import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { User } from '../models/User.js';

async function checkUsers() {
  await connectDB();

  const users = await User.find({}).lean();
  
  console.log(`\n=== Total users in database: ${users.length} ===\n`);
  
  if (users.length === 0) {
    console.log('No users found. You need to register first.');
  } else {
    users.forEach((user, index) => {
      console.log(`User ${index + 1}:`);
      console.log(`  Name: ${user.name}`);
      console.log(`  Phone: ${user.phone}`);
      console.log(`  Email: ${user.email || 'N/A'}`);
      console.log(`  Role: ${user.role}`);
      console.log(`  Active: ${user.isActive}`);
      console.log(`  Created: ${user.createdAt}`);
      console.log('');
    });
  }

  await mongoose.disconnect();
  process.exit(0);
}

checkUsers().catch((err) => {
  console.error('Error:', err);
  process.exit(1);
});
