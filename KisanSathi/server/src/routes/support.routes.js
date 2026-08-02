// Support ticket routes
import { Router } from 'express';
import multer from 'multer';
import { authRequired, requireRole, authOptional } from '../middleware/auth.middleware.js';
import * as ctrl from '../controllers/support.controller.js';

const r = Router();

// Use memory storage for Cloudinary uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|webp/;
    const extname = allowedTypes.test(file.originalname.toLowerCase().split('.').pop());
    const mimetype = allowedTypes.test(file.mimetype);
    if (extname && mimetype) {
      return cb(null, true);
    }
    cb(new Error('Only image files are allowed'));
  }
});

// User routes
r.post(
  '/',
  authOptional, // Optional authentication - works for both logged in and guest users
  upload.array('images', 5), // Max 5 images - auth optional for create
  ctrl.createTicket,
);

r.get(
  '/',
  authRequired,
  ctrl.getMyTickets,
);

r.get(
  '/:id',
  authRequired,
  ctrl.getTicketById,
);

r.patch(
  '/:id',
  authRequired,
  ctrl.updateTicket,
);

// Admin routes
r.get(
  '/admin/all',
  authRequired,
  requireRole('admin'),
  ctrl.getAllTickets,
);

r.patch(
  '/admin/:id',
  authRequired,
  requireRole('admin'),
  ctrl.adminUpdateTicket,
);

export default r;
