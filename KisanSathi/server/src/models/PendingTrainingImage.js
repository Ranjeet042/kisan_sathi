import mongoose from 'mongoose';

const pendingTrainingImageSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  imageUrl: {
    type: String,
    required: true
  },
  originalFilename: {
    type: String,
    default: 'unknown.jpg'
  },
  mimeType: {
    type: String,
    default: 'image/jpeg'
  },
  fileSize: {
    type: Number,
    default: 0
  },
  cropSlug: {
    type: String,
    default: 'unknown'
  },
  diagnosis: {
    type: String,
    default: 'unknown'
  },
  confidence: {
    type: Number,
    default: 0
  },
  source: {
    type: String,
    default: 'unknown'
  },
  suggestedClass: {
    type: String,
    default: 'unknown'
  },
  status: {
    type: String,
    enum: ['pending_training', 'approved', 'rejected', 'added_to_dataset'],
    default: 'pending_training'
  },
  reviewedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  reviewNotes: {
    type: String
  },
  reviewedAt: {
    type: Date
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

export const PendingTrainingImage = mongoose.model('PendingTrainingImage', pendingTrainingImageSchema);
