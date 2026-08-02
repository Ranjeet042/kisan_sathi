// Seed runner: drops and re-creates reference collections, then creates a
// default admin user so the system is usable from a fresh checkout.

import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { Crop } from '../models/Crop.js';
import { Scheme } from '../models/Scheme.js';
import { User } from '../models/User.js';
import { CROPS } from './crops.seed.js';
import { SCHEMES } from './schemes.seed.js';

async function run() {
  await connectDB();

  // Crops
  await Crop.deleteMany({});
  await Crop.insertMany(CROPS);
  // eslint-disable-next-line no-console
  console.log(`[seed] crops: ${await Crop.countDocuments()}`);

  // Schemes
  await Scheme.deleteMany({});
  await Scheme.insertMany(SCHEMES);
  // eslint-disable-next-line no-console
  console.log(`[seed] schemes: ${await Scheme.countDocuments()}`);

  // Default admin
  const adminPhone = process.env.ADMIN_PHONE || '9999999999';
  const adminPassword = process.env.ADMIN_PASSWORD || 'admin1234';
  const existing = await User.findOne({ phone: adminPhone });
  if (!existing) {
    const passwordHash = await User.hashPassword(adminPassword);
    await User.create({
      name: 'KisanSathi Admin',
      phone: adminPhone,
      passwordHash,
      role: 'admin',
      language: 'en',
    });
    // eslint-disable-next-line no-console
    console.log(`[seed] admin user: phone=${adminPhone} password=${adminPassword}`);
  } else {
    // eslint-disable-next-line no-console
    console.log(`[seed] admin user already exists: phone=${adminPhone}`);
  }

  await mongoose.disconnect();
  // eslint-disable-next-line no-console
  console.log('[seed] done');
  process.exit(0);
}

run().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('[seed] error', err);
  process.exit(1);
});
