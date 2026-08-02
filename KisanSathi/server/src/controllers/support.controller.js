// Support ticket controller for user problem reporting
import { SupportTicket } from '../models/SupportTicket.js';
import { User } from '../models/User.js';
import { sendSupportTicketEmail, sendRegistrationOTPEmail } from '../utils/sendemail.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { uploadImage } from '../utils/cloudinary.js';
import { paginate, parsePagination } from '../utils/pagination.js';

// Status/response/priority edits behave identically for the ticket owner and
// for an admin; only who is allowed to make them differs.
function applyTicketPatch(ticket, body) {
  if (body.status) {
    ticket.status = body.status;
    if (body.status === 'resolved') ticket.resolvedAt = new Date();
    if (body.status === 'closed') ticket.closedAt = new Date();
  }
  if (body.adminResponse) ticket.adminResponse = body.adminResponse;
  if (body.priority) ticket.priority = body.priority;
}

async function listTickets(req, res, filter, defaultLimit) {
  const { items, total, page, limit } = await paginate(SupportTicket, filter, {
    ...parsePagination(req.query, { defaultLimit }),
    refine: (query) => query.lean(),
  });
  res.json({ tickets: items, total, page, limit });
}

export const createTicket = asyncHandler(async (req, res) => {
  const body = req.body;
  const userId = req.userId;

  let userName, userEmail, userPhone;

  if (userId) {
    // Authenticated user
    const user = await User.findById(userId);
    if (!user) throw new ApiError(404, 'User not found', 'not_found');
    userName = user.name;
    userEmail = user.email;
    userPhone = user.phone;
  } else {
    // Non-authenticated user - require contact info
    if (!body.name || !body.email || !body.phone) {
      throw new ApiError(400, 'Name, email, and phone are required for non-authenticated users', 'missing_info');
    }
    userName = body.name;
    userEmail = body.email;
    userPhone = body.phone;
  }

  // Validate required fields
  if (!body.subject || !body.description) {
    throw new ApiError(400, 'Subject and description are required', 'missing_fields');
  }

  // Validate field lengths
  if (body.subject.length < 3 || body.subject.length > 200) {
    throw new ApiError(400, 'Subject must be between 3 and 200 characters', 'invalid_subject');
  }
  if (body.description.length < 10 || body.description.length > 2000) {
    throw new ApiError(400, 'Description must be between 10 and 2000 characters', 'invalid_description');
  }

  // Upload images to Cloudinary
  const imageUrls = [];
  if (req.files && req.files.length > 0) {
    console.log('[support] Processing', req.files.length, 'files for upload');
    for (const file of req.files) {
      try {
        console.log('[support] Uploading file:', file.originalname, 'size:', file.size, 'mimetype:', file.mimetype);
        const url = await uploadImage(file.buffer, 'kisansathi/support-tickets');
        console.log('[support] Image uploaded to Cloudinary:', url);
        imageUrls.push(url);
      } catch (uploadError) {
        console.error('[support] Cloudinary upload failed for file:', file.originalname, uploadError);
        // Continue with other images even if one fails
      }
    }
    console.log('[support] Final image URLs:', imageUrls);
  } else {
    console.log('[support] No files provided for upload');
  }

  const ticket = await SupportTicket.create({
    userId: userId || null,
    userName,
    userEmail,
    userPhone,
    subject: body.subject,
    description: body.description,
    category: body.category || 'other',
    priority: body.priority || 'medium',
    images: imageUrls,
  });

  // Send email notification to admin
  await sendSupportTicketEmail(ticket);

  res.status(201).json({ ticket });
});

export const getMyTickets = asyncHandler(async (req, res) => {
  const { status } = req.query;

  const filter = { userId: req.userId };
  if (status) filter.status = status;

  await listTickets(req, res, filter, 10);
});

export const getTicketById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const userId = req.userId;

  const ticket = await SupportTicket.findOne({ _id: id, userId }).lean();
  if (!ticket) throw new ApiError(404, 'Ticket not found', 'not_found');

  res.json({ ticket });
});

export const updateTicket = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const body = req.body;
  const userId = req.userId;

  const ticket = await SupportTicket.findOne({ _id: id, userId });
  if (!ticket) throw new ApiError(404, 'Ticket not found', 'not_found');

  applyTicketPatch(ticket, body);

  await ticket.save();

  res.json({ ticket });
});

// Admin only endpoints
export const getAllTickets = asyncHandler(async (req, res) => {
  const { status, priority } = req.query;

  const filter = {};
  if (status) filter.status = status;
  if (priority) filter.priority = priority;

  await listTickets(req, res, filter, 20);
});

export const adminUpdateTicket = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const body = req.body;
  const adminId = req.userId;

  const ticket = await SupportTicket.findById(id);
  if (!ticket) throw new ApiError(404, 'Ticket not found', 'not_found');

  applyTicketPatch(ticket, body);
  ticket.adminId = adminId;

  await ticket.save();

  res.json({ ticket });
});
