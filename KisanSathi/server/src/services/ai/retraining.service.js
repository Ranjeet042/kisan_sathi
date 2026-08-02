// Retraining the disease classifier from admin-approved images. Both the
// admin "retrain now" endpoint and the monthly scheduler job run exactly this
// sequence: collect approved images, hand their Cloudinary URLs to the ML
// service, and mark them as consumed when training succeeded.

import axios from 'axios';
import { config } from '../../config/env.js';
import { PendingTrainingImage } from '../../models/PendingTrainingImage.js';

// Returns the raw ML service response body, or `null` when there is nothing
// approved to train on.
export async function retrainFromApprovedImages() {
  const approvedImages = await PendingTrainingImage.find({
    status: 'approved',
    imageUrl: { $exists: true, $ne: null },
  }).select('imageUrl cropSlug diagnosis suggestedClass confidence').lean();

  if (approvedImages.length === 0) return null;

  const response = await axios.post(`${config.ML_SERVICE_URL}/api/disease/retrain`, {
    images: approvedImages.map((img) => ({
      imageUrl: img.imageUrl,
      cropSlug: img.cropSlug,
      diagnosis: img.suggestedClass || img.diagnosis,
      confidence: img.confidence,
    })),
    timeout: 1800000, // 30 minutes timeout for training
  });

  if (response.data.status === 'success') {
    await PendingTrainingImage.updateMany(
      { status: 'approved', imageUrl: { $in: approvedImages.map((img) => img.imageUrl) } },
      { status: 'added_to_dataset', reviewedAt: new Date() },
    );
  }

  return response.data;
}
