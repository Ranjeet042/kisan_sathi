// Auth controller: register, login, me, refresh.
import { sendOTPEmail, sendRegistrationOTPEmail } from "../utils/sendemail.js";
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { signToken } from '../services/token.service.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { isSupportedLang } from '../utils/languages.js';

const registerSchema = z.object({
  name: z.string().min(2).max(80),
  phone: z.string().min(8).max(15),
  email: z.string().email(),
  password: z.string().min(6).max(72),
  language: z.string().refine(isSupportedLang, 'unsupported language').optional(),
  farm: z.object({
    name: z.string().optional(),
    lat: z.number().optional(),
    lon: z.number().optional(),
    state: z.string().optional(),
    district: z.string().optional(),
    village: z.string().optional(),
    areaHectares: z.number().optional(),
    soilType: z.string().optional(),
  }).optional(),
});

export const register = asyncHandler(async (req, res) => {
  const body = registerSchema.parse(req.body);
  
  // Verify OTP if provided
  if (body.otp) {
    const email = body.email.toLowerCase().trim();
    const storedOtpData = req.app.locals.registrationOtps?.[email];
    
    if (!storedOtpData) {
      throw new ApiError(400, 'OTP expired or not found. Please request a new OTP', 'otp_invalid');
    }
    
    if (storedOtpData.expires < new Date()) {
      delete req.app.locals.registrationOtps[email];
      throw new ApiError(400, 'OTP expired. Please request a new OTP', 'otp_expired');
    }
    
    const otpValid = await bcrypt.compare(body.otp, storedOtpData.otpHash);
    if (!otpValid) {
      throw new ApiError(400, 'Invalid OTP', 'otp_invalid');
    }
    
    // OTP verified, remove it from storage
    delete req.app.locals.registrationOtps[email];
  }

  const exists = await User.findOne({ phone: body.phone }).lean();
  if (exists) throw new ApiError(409, 'Phone already registered', 'phone_in_use');
  const emailTaken = await User.findOne({ email: body.email.toLowerCase().trim() }).lean();
  if (emailTaken) throw new ApiError(409, 'Email already registered', 'email_in_use');

  const passwordHash = await User.hashPassword(body.password);
  const user = await User.create({
    name: body.name,
    phone: body.phone,
    email: body.email,
    passwordHash,
    language: body.language || 'en',
    farm: body.farm || {},
    isEmailVerified: !!body.otp, // Mark email as verified if OTP was provided
  });
  const token = signToken({ sub: user._id.toString(), role: user.role });
  res.status(201).json({ token, user: user.toSafeJSON() });
});

const loginSchema = z.object({
  phone: z.string().min(8).max(15),
  password: z.string().min(6).max(72),
});

export const login = asyncHandler(async (req, res) => {
  const body = loginSchema.parse(req.body);
  const user = await User.findOne({ phone: body.phone });
  if (!user) throw new ApiError(401, 'Invalid credentials', 'invalid_credentials');
  if (!user.isActive) throw new ApiError(403, 'Account disabled', 'account_disabled');
  const ok = await user.verifyPassword(body.password);
  if (!ok) throw new ApiError(401, 'Invalid credentials', 'invalid_credentials');
  const token = signToken({ sub: user._id.toString(), role: user.role });
  res.json({ token, user: user.toSafeJSON() });
});

export const me = asyncHandler(async (req, res) => {
  const user = await User.findById(req.userId).lean();
  if (!user) throw new ApiError(404, 'User not found', 'not_found');
  res.json({ user });
});

const updateProfileSchema = z.object({
  name: z.string().min(2).max(80).optional(),
  email: z.string().email().optional().nullable(),
  language: z.string().refine(isSupportedLang).optional(),
  farm: z.object({
    name: z.string().optional(),
    lat: z.number().optional(),
    lon: z.number().optional(),
    state: z.string().optional(),
    district: z.string().optional(),
    village: z.string().optional(),
    areaHectares: z.number().optional(),
    soilType: z.string().optional(),
  }).optional(),
  crops: z.array(z.string()).optional(),
  experienceYears: z.number().min(0).max(80).optional(),
});

export const updateMe = asyncHandler(async (req, res) => {
  const patch = updateProfileSchema.parse(req.body);
  try {
    const user = await User.findByIdAndUpdate(req.userId, patch, { new: true, runValidators: true });
    if (!user) throw new ApiError(404, 'User not found', 'not_found');
    res.json({ user: user.toSafeJSON() });
  } catch (err) {
    if (err.code === 11000 && err.keyPattern?.email) {
      throw new ApiError(409, 'That email is already used by another account', 'email_in_use');
    }
    throw err;
  }
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(6),
  newPassword: z.string().min(6).max(72),
});

export const changePassword = asyncHandler(async (req, res) => {
  const body = changePasswordSchema.parse(req.body);
  const user = await User.findById(req.userId);
  if (!user) throw new ApiError(404, 'User not found', 'not_found');
  const ok = await user.verifyPassword(body.currentPassword);
  if (!ok) throw new ApiError(401, 'Current password is wrong', 'invalid_credentials');
  user.passwordHash = await User.hashPassword(body.newPassword);
  await user.save();
  res.json({ ok: true });
});

// --- Forgot password (phone-based OTP) --------------------------------------
// Farmers register with phone, not email, so reset works via a 6-digit OTP
// tied to the phone number. NOTE: no SMS gateway (Twilio/MSG91/etc.) is wired
// up in this project yet — in non-production we return the OTP in the API
// response and log it, purely so the flow is testable end-to-end. Before a
// real launch, replace the `if (process.env.NODE_ENV !== 'production')` block
// below with an actual SMS send call and stop returning the OTP in the body.
const forgotPasswordSchema = z.object({
  email: z.string().email(),
});
const resetPasswordSchema = z.object({
  email: z.string().email(),
  otp: z.string().length(6),
  newPassword: z.string().min(6).max(72),
});

// Registration OTP schema
const sendRegistrationOtpSchema = z.object({
  email: z.string().email(),
});

export const sendRegistrationOTP = asyncHandler(async (req, res) => {
  const { email } = sendRegistrationOtpSchema.parse(req.body);

  // Check if email already exists
  const existingUser = await User.findOne({ email: email.toLowerCase().trim() });
  if (existingUser) {
    throw new ApiError(409, 'Email already registered', 'email_in_use');
  }

  // Generate and store OTP
  const otp = String(Math.floor(100000 + Math.random() * 900000));
  const otpHash = await User.hashPassword(otp);
  const otpExpires = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

  // Store OTP temporarily (we'll use a temporary collection or in-memory for now)
  // For simplicity, we'll store it in a temporary object or use the existing User model approach
  // Since we don't have a user yet, we'll use a different approach
  // Let's create a temporary OTP storage in the database or use Redis
  
  // For now, we'll send the OTP and return it in dev mode
  await sendRegistrationOTPEmail(email, otp);

  let devOtp;
  if (process.env.NODE_ENV !== "production") {
    console.log(`[dev-only] Registration OTP for ${email}: ${otp}`);
    devOtp = otp;
  }

  // Store OTP in a temporary way - we'll use a simple approach with a TTL
  // In production, use Redis or a dedicated OTP collection
  req.app.locals.registrationOtps = req.app.locals.registrationOtps || {};
  req.app.locals.registrationOtps[email.toLowerCase().trim()] = {
    otpHash,
    expires: otpExpires
  };

  res.json({
    ok: true,
    message: "OTP sent to your email",
    devOtp,
  });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = forgotPasswordSchema.parse(req.body);

  const user = await User.findOne({ email });
  let devOtp;

  if (user) {
    const otp = String(Math.floor(100000 + Math.random() * 900000));

    user.resetOtpHash = await User.hashPassword(otp);
    user.resetOtpExpires = new Date(Date.now() + 10 * 60 * 1000);
    await user.save();

    if (user.email) {
      await sendOTPEmail(user.email, otp);
    }

    if (process.env.NODE_ENV !== "production") {
      console.log(`[dev-only] Password reset OTP for ${email}: ${otp}`);
      devOtp = otp;
    }
  }

  res.json({
    ok: true,
    message: "If this email is registered, an OTP has been sent.",
    devOtp,
  });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const body = resetPasswordSchema.parse(req.body);
  const user = await User.findOne({ email: body.email })
  .select('+resetOtpHash +resetOtpExpires');
  if (!user || !user.resetOtpHash || !user.resetOtpExpires || user.resetOtpExpires < new Date()) {
    throw new ApiError(400, 'OTP is invalid or expired', 'otp_invalid');
  }
  const ok = await bcrypt.compare(body.otp, user.resetOtpHash);
  if (!ok) throw new ApiError(400, 'OTP is invalid or expired', 'otp_invalid');
  user.passwordHash = await User.hashPassword(body.newPassword);
  user.resetOtpHash = undefined;
  user.resetOtpExpires = undefined;
  await user.save();
  res.json({ ok: true });
});

// Admin-only: list users with search + pagination.
export const adminListUsers = asyncHandler(async (req, res) => {
  const { q = '', page = 1, limit = 20, role } = req.query;
  const filter = {};
  if (q) filter.$or = [
    { name: { $regex: q, $options: 'i' } },
    { phone: { $regex: q, $options: 'i' } },
  ];
  if (role) filter.role = role;
  const skip = (Number(page) - 1) * Number(limit);
  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(Number(limit)).lean(),
    User.countDocuments(filter),
  ]);
  res.json({ users: users.map((u) => ({ ...u, passwordHash: undefined })), total, page: Number(page), limit: Number(limit) });
});

export const adminSetActive = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { isActive } = z.object({ isActive: z.boolean() }).parse(req.body);
  const user = await User.findByIdAndUpdate(id, { isActive }, { new: true });
  if (!user) throw new ApiError(404, 'User not found', 'not_found');
  res.json({ user: user.toSafeJSON() });
});
