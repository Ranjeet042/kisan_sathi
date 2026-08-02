// Support Ticket model for user problem reporting

import mongoose from 'mongoose';

const SupportTicketSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: false }, // Optional for guest users
    userName: { type: String, required: true },
    userEmail: { type: String, required: true },
    userPhone: { type: String, required: true },
    
    // Problem details
    subject: { type: String, required: true },
    description: { type: String, required: true },
    category: { 
      type: String, 
      enum: ['technical', 'account', 'payment', 'feature_request', 'bug_report', 'other'],
      default: 'other'
    },
    
    // Attachments
    images: [{ type: String }], // Array of image URLs
    
    // Status tracking
    status: { 
      type: String, 
      enum: ['pending', 'in_progress', 'resolved', 'closed'],
      default: 'pending'
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'urgent'],
      default: 'medium'
    },
    
    // Admin response
    adminResponse: { type: String },
    adminId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    
    // Metadata
    resolvedAt: { type: Date },
    closedAt: { type: Date },
  },
  { timestamps: true },
);

export const SupportTicket = mongoose.model('SupportTicket', SupportTicketSchema);
