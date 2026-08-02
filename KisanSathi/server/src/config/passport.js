import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import { User } from '../models/User.js';
import { signToken } from '../services/token.service.js';

// Google OAuth Strategy
passport.use(
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL: process.env.GOOGLE_CALLBACK_URL || '/auth/google/callback',
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        // Check if user exists by Google ID
        let user = await User.findOne({ googleId: profile.id });

        if (user) {
          // User exists, return token
          const token = signToken({ sub: user._id.toString(), role: user.role });
          return done(null, { token, user: user.toSafeJSON() });
        }

        // Check if user exists by email (for linking accounts)
        if (profile.emails && profile.emails[0]) {
          const email = profile.emails[0].value.toLowerCase().trim();
          user = await User.findOne({ email });

          if (user) {
            // Link Google account to existing user
            user.googleId = profile.id;
            user.provider = 'google';
            user.isEmailVerified = true;
            await user.save();
            const token = signToken({ sub: user._id.toString(), role: user.role });
            return done(null, { token, user: user.toSafeJSON() });
          }

          // Create new user with Google
          user = await User.create({
            name: profile.displayName || profile.name?.givenName || 'Google User',
            email: email,
            googleId: profile.id,
            provider: 'google',
            isEmailVerified: true,
            language: 'en',
          });

          const token = signToken({ sub: user._id.toString(), role: user.role });
          return done(null, { token, user: user.toSafeJSON() });
        }

        // No email available
        return done(new Error('No email provided by Google'), null);
      } catch (error) {
        return done(error, null);
      }
    }
  )
);

export default passport;
