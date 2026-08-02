// Auth router: /api/auth

import { Router } from 'express';
import { body } from 'express-validator';
import { authRequired } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { authLimiter } from '../middleware/rateLimit.middleware.js';
import * as ctrl from '../controllers/auth.controller.js';
import passport from '../config/passport.js';

const r = Router();

r.post(
  '/register',
  authLimiter,
  body('name').isString().isLength({ min: 2 }),
  body('phone').isString().isLength({ min: 8, max: 15 }),
  body('email').isEmail(),
  body('password').isString().isLength({ min: 6, max: 72 }),
  body('otp').optional().isString().isLength({ min: 6, max: 6 }),
  validate,
  ctrl.register,
);

r.post(
  '/send-registration-otp',
  authLimiter,
  body('email').isEmail(),
  validate,
  ctrl.sendRegistrationOTP,
);

r.post(
  '/login',
  authLimiter,
  body('phone').isString(),
  body('password').isString(),
  validate,
  ctrl.login,
);

r.get('/me', authRequired, ctrl.me);

r.patch('/me', authRequired, ctrl.updateMe);

r.post(
  '/forgot-password',
  authLimiter,
  body('email').isEmail(),
  validate,
  ctrl.forgotPassword,
);

r.post(
  '/reset-password',
  authLimiter,
  body('email').isEmail(),
  body('otp').isString().isLength({ min: 6, max: 6 }),
  body('newPassword').isString().isLength({ min: 6, max: 72 }),
  validate,
  ctrl.resetPassword,
);

r.post(
  '/change-password',
  authLimiter,
  authRequired,
  body('currentPassword').isString().isLength({ min: 6 }),
  body('newPassword').isString().isLength({ min: 6 }),
  validate,
  ctrl.changePassword,
);

// Google OAuth routes
r.get('/google', passport.authenticate('google', { scope: ['profile', 'email'], session: false }));

r.get(
  '/google/callback',
  passport.authenticate('google', { failureRedirect: `${process.env.CLIENT_URL || 'http://localhost:5173'}/login?error=google_auth_failed`, session: false }),
  (req, res) => {
    // Successful authentication
    const { token, user } = req.user;
    res.redirect(`${process.env.CLIENT_URL || 'http://localhost:5173'}/auth/callback?token=${token}&user=${encodeURIComponent(JSON.stringify(user))}`);
  }
);

export default r;