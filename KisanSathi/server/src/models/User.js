// User model: shared between farmer and admin roles. Farmer profile embeds
// farm/agronomic context so we don't need a join for every chat turn.

import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const FarmLocationSchema = new mongoose.Schema(
  {
    name: { type: String, default: 'My farm' },
    lat: Number,
    lon: Number,
    state: String,
    district: String,
    village: String,
    areaHectares: Number,
    // ICAR (Indian Council of Agricultural Research) classifies Indian soils
    // into 8 major types — using these instead of a generic loamy/sandy/clay
    // texture scale so the name matches what an Indian farmer actually knows
    // their region's soil as (e.g. "black soil" / "kali mitti", not "clay").
    soilType: {
      type: String,
      enum: ['alluvial', 'black', 'red_yellow', 'laterite', 'arid_desert', 'saline_alkaline', 'peaty_marshy', 'forest_mountain', 'unknown'],
      default: 'unknown',
    },
  },
  { _id: false },
);

const UserSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, sparse: true, unique: true, index: true, trim: true },
    // unique + sparse: every registered user has an email (required at
    // signup), but sparse still allows old/legacy null values without a
    // duplicate-key clash. unique matters because forgot-password looks
    // users up BY email — without it, two accounts could collide on the
    // same address and reset the wrong one.
    email: { type: String, lowercase: true, trim: true, sparse: true, unique: true, index: true },
    passwordHash: { type: String, sparse: true },
    role: { type: String, enum: ['farmer', 'admin', 'extension_worker'], default: 'farmer' },
    language: { type: String, default: 'en' },
    isActive: { type: Boolean, default: true },

    // Farmer profile fields
    farm: { type: FarmLocationSchema, default: () => ({}) },
    crops: { type: [String], default: [] }, // ['rice', 'wheat']
    experienceYears: { type: Number, default: 0 },
    devices: { type: [String], default: [] }, // push tokens / device ids

    // Admin
    permissions: { type: [String], default: [] },

    // Forgot-password OTP (phone-based — no email required to register).
    resetOtpHash: { type: String, select: false },
    resetOtpExpires: { type: Date, select: false },

    // Registration email verification OTP
    registrationOtpHash: { type: String, select: false },
    registrationOtpExpires: { type: Date, select: false },
    isEmailVerified: { type: Boolean, default: false },

    // Google OAuth
    googleId: { type: String, sparse: true, unique: true, index: true },
    provider: { type: String, enum: ['local', 'google'], default: 'local' },
  },
  { timestamps: true },
);

UserSchema.methods.verifyPassword = function (plain) {
  return bcrypt.compare(plain, this.passwordHash);
};

UserSchema.statics.hashPassword = async function (plain) {
  const rounds = Number(process.env.BCRYPT_ROUNDS || 12);
  return bcrypt.hash(plain, rounds);
};

UserSchema.methods.toSafeJSON = function () {
  const obj = this.toObject({ versionKey: false });
  delete obj.passwordHash;
  return obj;
};

export const User = mongoose.model('User', UserSchema);
