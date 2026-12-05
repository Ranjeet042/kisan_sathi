// Admin routes: user management, scheme/crop seeding view, simple stats.

import { Router } from 'express';
import { authRequired, requireRole } from '../middleware/auth.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as authCtrl from '../controllers/auth.controller.js';
import { User } from '../models/User.js';
import { Listing } from '../models/Listing.js';
import { Chat } from '../models/Chat.js';
import { DiseaseReport } from '../models/DiseaseReport.js';
import { Scheme } from '../models/Scheme.js';
import { PendingTrainingImage } from '../models/PendingTrainingImage.js';
import { mlHealthy, recordUnverifiedSample } from '../services/ai/ml.client.js';
import { deleteImage, extractPublicId } from '../utils/cloudinary.js';
import axios from 'axios';
import { config } from '../config/env.js';
import { containsRegex } from '../utils/regex.js';

const r = Router();
r.use(authRequired, requireRole('admin'));

r.get('/users', authCtrl.adminListUsers);
r.patch('/users/:id/active', authCtrl.adminSetActive);

r.get('/stats', asyncHandler(async (req, res) => {
  const [users, listings, chats, diseases, schemes, pendingTrainingImages] = await Promise.all([
    User.countDocuments(),
    Listing.countDocuments(),
    Chat.countDocuments(),
    DiseaseReport.countDocuments(),
    Scheme.countDocuments(),
    PendingTrainingImage.countDocuments(),
  ]);
  
  // Additional disease report stats
  const [diseasesWithImages, diseasesWithoutImages, lowConfidenceDiseases] = await Promise.all([
    DiseaseReport.countDocuments({ imageUrl: { $exists: true, $ne: null } }),
    DiseaseReport.countDocuments({ imageUrl: { $exists: false } }),
    DiseaseReport.countDocuments({ 'diagnosis.confidence': { $lt: 0.5 } }),
  ]);
  
  res.json({ 
    users, 
    listings, 
    chats, 
    diseases, 
    schemes, 
    pendingTrainingImages,
    diseaseDetails: {
      withImages: diseasesWithImages,
      withoutImages: diseasesWithoutImages,
      lowConfidence: lowConfidenceDiseases
    }
  });
}));

// Disease Report Management for Admin
r.get('/disease-reports', asyncHandler(async (req, res) => {
  const { 
    page = 1, 
    limit = 20, 
    cropSlug, 
    disease, 
    minConfidence, 
    maxConfidence,
    hasImage,
    startDate,
    endDate,
    olderThanDays,  // Filter reports older than X days
    noResponse,     // Filter reports with no response (low confidence or unknown disease)
    sortBy = 'createdAt',
    sortOrder = 'desc'
  } = req.query;
  
  const filter = {};
  
  // Filter by crop
  if (cropSlug) filter.cropSlug = cropSlug;
  
  // Filter by disease name
  if (disease) filter['diagnosis.disease'] = containsRegex(disease);
  
  // Filter by confidence range
  if (minConfidence || maxConfidence) {
    filter['diagnosis.confidence'] = {};
    if (minConfidence) filter['diagnosis.confidence'].$gte = Number(minConfidence);
    if (maxConfidence) filter['diagnosis.confidence'].$lte = Number(maxConfidence);
  }
  
  // Filter by image presence
  if (hasImage === 'true') {
    filter.imageUrl = { $exists: true, $ne: null };
  } else if (hasImage === 'false') {
    filter.imageUrl = { $exists: false };
  }
  
  // Filter by date range
  if (startDate || endDate) {
    filter.createdAt = {};
    if (startDate) filter.createdAt.$gte = new Date(startDate);
    if (endDate) filter.createdAt.$lte = new Date(endDate);
  }
  
  // Filter reports older than X days (for cleanup)
  if (olderThanDays) {
    const daysAgo = new Date();
    daysAgo.setDate(daysAgo.getDate() - Number(olderThanDays));
    filter.createdAt = { $lt: daysAgo };
  }
  
  // Filter reports with no response (low confidence or unknown disease)
  if (noResponse === 'true') {
    filter.$or = [
      { 'diagnosis.disease': 'unknown' },
      { 'diagnosis.disease': containsRegex('unknown') },
      { 'diagnosis.confidence': { $lt: 0.5 } }
    ];
  }
  
  const skip = (Number(page) - 1) * Number(limit);
  
  // Sort options
  const sortableFields = ['createdAt', 'updatedAt', 'cropSlug', 'diagnosis.confidence', 'diagnosis.disease'];
  const sortField = sortableFields.includes(String(sortBy)) ? String(sortBy) : 'createdAt';
  const sortOptions = { [sortField]: sortOrder === 'desc' ? -1 : 1 };
  
  const [reports, total] = await Promise.all([
    DiseaseReport.find(filter)
      .sort(sortOptions)
      .skip(skip)
      .limit(Number(limit))
      .populate('user', 'name phone email farm')
      .lean(),
    DiseaseReport.countDocuments(filter),
  ]);
  
  res.json({ 
    reports, 
    total, 
    page: Number(page), 
    limit: Number(limit),
    filters: { cropSlug, disease, minConfidence, maxConfidence, hasImage, startDate, endDate, olderThanDays, noResponse }
  });
}));

// Get single disease report details
r.get('/disease-reports/:id', asyncHandler(async (req, res) => {
  const report = await DiseaseReport.findById(req.params.id)
    .populate('user', 'name phone email farm')
    .lean();
  
  if (!report) {
    return res.status(404).json({ error: { code: 'not_found', message: 'Disease report not found' } });
  }
  
  res.json({ report });
}));

// Delete disease report with Cloudinary image cleanup
r.delete('/disease-reports/:id', asyncHandler(async (req, res) => {
  const report = await DiseaseReport.findById(req.params.id);
  
  if (!report) {
    return res.status(404).json({ error: { code: 'not_found', message: 'Disease report not found' } });
  }
  
  // Delete image from Cloudinary if exists
  if (report.imageUrl) {
    try {
      const publicId = extractPublicId(report.imageUrl);
      if (publicId) {
        console.log('[admin] Deleting image from Cloudinary:', publicId);
        await deleteImage(publicId);
        console.log('[admin] Cloudinary image deleted successfully');
      } else {
        console.warn('[admin] Could not extract public ID from URL:', report.imageUrl);
      }
    } catch (cloudinaryError) {
      console.error('[admin] Failed to delete image from Cloudinary:', cloudinaryError);
      // Continue with MongoDB deletion even if Cloudinary deletion fails
    }
  }
  
  // Delete the report from MongoDB
  await DiseaseReport.findByIdAndDelete(req.params.id);
  
  console.log('[admin] Disease report deleted:', req.params.id);
  res.json({ 
    success: true, 
    message: 'Disease report deleted successfully',
    deletedId: req.params.id 
  });
}));

// Bulk delete disease reports with Cloudinary cleanup
r.post('/disease-reports/bulk-delete', asyncHandler(async (req, res) => {
  const { reportIds } = req.body;
  
  if (!Array.isArray(reportIds) || reportIds.length === 0) {
    return res.status(400).json({ error: { code: 'invalid_input', message: 'reportIds must be a non-empty array' } });
  }
  
  const results = {
    success: 0,
    failed: 0,
    errors: []
  };
  
  for (const reportId of reportIds) {
    try {
      const report = await DiseaseReport.findById(reportId);
      
      if (!report) {
        results.failed++;
        results.errors.push({ id: reportId, error: 'Report not found' });
        continue;
      }
      
      // Delete image from Cloudinary if exists
      if (report.imageUrl) {
        try {
          const publicId = extractPublicId(report.imageUrl);
          if (publicId) {
            await deleteImage(publicId);
          }
        } catch (cloudinaryError) {
          console.error('[admin] Failed to delete Cloudinary image for report:', reportId, cloudinaryError);
        }
      }
      
      // Delete from MongoDB
      await DiseaseReport.findByIdAndDelete(reportId);
      results.success++;
      
    } catch (error) {
      results.failed++;
      results.errors.push({ id: reportId, error: error.message });
    }
  }
  
  res.json({ 
    success: true, 
    message: `Deleted ${results.success} reports, ${results.failed} failed`,
    results 
  });
}));

// Quick cleanup: Delete old/low-confidence reports automatically
r.post('/disease-reports/cleanup', asyncHandler(async (req, res) => {
  const { 
    olderThanDays = 30,      // Delete reports older than 30 days
    lowConfidence = 0.3,     // Delete reports with confidence below 30%
    noImageOnly = false,      // Only delete reports without images
    limit = 100              // Maximum number of reports to delete in one run
  } = req.body;
  
  const filter = {
    createdAt: { $lt: new Date(Date.now() - (olderThanDays * 24 * 60 * 60 * 1000)) },
    'diagnosis.confidence': { $lt: lowConfidence }
  };
  
  // Only delete reports without images if specified
  if (noImageOnly) {
    filter.imageUrl = { $exists: false };
  }
  
  const reportsToDelete = await DiseaseReport.find(filter)
    .limit(Number(limit))
    .lean();
  
  if (reportsToDelete.length === 0) {
    return res.json({ 
      success: true, 
      message: 'No reports found matching cleanup criteria',
      deleted: 0,
      skipped: 0
    });
  }
  
  const results = {
    deleted: 0,
    skipped: 0,
    cloudinaryErrors: 0,
    errors: []
  };
  
  for (const report of reportsToDelete) {
    try {
      // Delete image from Cloudinary if exists
      if (report.imageUrl) {
        try {
          const publicId = extractPublicId(report.imageUrl);
          if (publicId) {
            await deleteImage(publicId);
          }
        } catch (cloudinaryError) {
          console.error('[admin] Cloudinary deletion failed for report:', report._id, cloudinaryError);
          results.cloudinaryErrors++;
        }
      }
      
      // Delete from MongoDB
      await DiseaseReport.findByIdAndDelete(report._id);
      results.deleted++;
      
    } catch (error) {
      results.skipped++;
      results.errors.push({ id: report._id, error: error.message });
    }
  }
  
  res.json({ 
    success: true, 
    message: `Cleanup completed: ${results.deleted} deleted, ${results.skipped} skipped`,
    results,
    criteria: { olderThanDays, lowConfidence, noImageOnly, limit }
  });
}));

// List pending training images for ML model improvement
r.get('/pending-training-images', asyncHandler(async (req, res) => {
  const { status, cropSlug, page = 1, limit = 50 } = req.query;
  
  const filter = {};
  if (status) filter.status = status;
  if (cropSlug) filter.cropSlug = cropSlug;
  
  const skip = (Number(page) - 1) * Number(limit);
  
  const [images, total] = await Promise.all([
    PendingTrainingImage.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit))
      .populate('user', 'name phone')
      .populate('reviewedBy', 'name')
      .lean(),
    PendingTrainingImage.countDocuments(filter),
  ]);
  
  res.json({ images, total, page: Number(page), limit: Number(limit) });
}));

// Update pending training image status
r.patch('/pending-training-images/:id', asyncHandler(async (req, res) => {
  const { status, suggestedClass, reviewNotes } = req.body;
  
  const validStatuses = ['pending_training', 'approved', 'rejected', 'added_to_dataset'];
  if (status && !validStatuses.includes(status)) {
    return res.status(400).json({ error: { code: 'invalid_status', message: 'Invalid status' } });
  }
  
  const updateData = {};
  if (status) updateData.status = status;
  if (suggestedClass) updateData.suggestedClass = suggestedClass;
  if (reviewNotes) updateData.reviewNotes = reviewNotes;
  if (status && status !== 'pending_training') {
    updateData.reviewedBy = req.userId;
    updateData.reviewedAt = new Date();
  }
  
  const image = await PendingTrainingImage.findByIdAndUpdate(
    req.params.id,
    updateData,
    { new: true }
  ).populate('user', 'name phone').populate('reviewedBy', 'name');
  
  if (!image) {
    return res.status(404).json({ error: { code: 'not_found', message: 'Pending training image not found' } });
  }
  
  res.json({ image });
}));

// Trigger ML model retraining
r.post('/ml/retrain', asyncHandler(async (req, res) => {
  const isHealthy = await mlHealthy();
  if (!isHealthy) {
    return res.status(503).json({ error: { code: 'ml_service_unavailable', message: 'ML service is not running' } });
  }

  try {
    // Get approved training images from MongoDB with Cloudinary URLs
    const approvedImages = await PendingTrainingImage.find({ 
      status: 'approved',
      imageUrl: { $exists: true, $ne: null }
    }).select('imageUrl cropSlug diagnosis suggestedClass confidence').lean();

    if (approvedImages.length === 0) {
      return res.status(400).json({ 
        error: { code: 'no_training_data', message: 'No approved training images found' } 
      });
    }

    // Send Cloudinary URLs to ML service for retraining
    const response = await axios.post(`${config.ML_SERVICE_URL}/api/disease/retrain`, {
      images: approvedImages.map(img => ({
        imageUrl: img.imageUrl,
        cropSlug: img.cropSlug,
        diagnosis: img.suggestedClass || img.diagnosis,
        confidence: img.confidence,
      })),
      timeout: 1800000, // 30 minutes timeout for training
    });
    
    // Mark images as trained if training was successful
    if (response.data.status === 'success') {
      await PendingTrainingImage.updateMany(
        { status: 'approved', imageUrl: { $in: approvedImages.map(img => img.imageUrl) } },
        { status: 'added_to_dataset', reviewedAt: new Date() }
      );
    }
    
    res.json({ 
      success: response.data.status === 'success',
      message: response.data.message,
      imagesProcessed: response.data.images_processed,
      trainingDuration: response.data.training_duration_seconds,
      validation: response.data.validation,
      trainingLogs: response.data.training_logs,
      modelPath: response.data.model_path,
      backupPath: response.data.backup_path,
    });
  } catch (err) {
    console.error('[admin] ML retraining failed:', err?.message || err);
    res.status(500).json({ 
      error: { code: 'retrain_failed', message: 'Failed to start retraining' },
      details: err?.response?.data || err?.message
    });
  }
}));

// Export approved training images for manual review
r.get('/ml/export-dataset', asyncHandler(async (req, res) => {
  const { status = 'approved' } = req.query;
  
  const images = await PendingTrainingImage.find({ status })
    .sort({ createdAt: -1 })
    .populate('user', 'name phone')
    .populate('reviewedBy', 'name')
    .lean();
  
  // Format for export
  const dataset = images.map(img => ({
    imageUrl: img.imageUrl,
    originalFilename: img.originalFilename,
    cropSlug: img.cropSlug,
    diagnosis: img.diagnosis,
    suggestedClass: img.suggestedClass || img.diagnosis,
    confidence: img.confidence,
    source: img.source,
    reviewNotes: img.reviewNotes,
    reviewedBy: img.reviewedBy?.name,
    reviewedAt: img.reviewedAt,
  }));
  
  res.json({ 
    dataset, 
    total: dataset.length,
    exportedAt: new Date().toISOString()
  });
}));

// Get ML service status
r.get('/ml/status', asyncHandler(async (req, res) => {
  const isHealthy = await mlHealthy();
  
  // Get training dataset stats
  const [pending, approved, rejected, added] = await Promise.all([
    PendingTrainingImage.countDocuments({ status: 'pending_training' }),
    PendingTrainingImage.countDocuments({ status: 'approved' }),
    PendingTrainingImage.countDocuments({ status: 'rejected' }),
    PendingTrainingImage.countDocuments({ status: 'added_to_dataset' }),
  ]);
  
  res.json({ 
    mlServiceRunning: isHealthy,
    datasetStats: {
      pending,
      approved,
      rejected,
      added,
      total: pending + approved + rejected + added
    }
  });
}));

// Admin marketplace listing management
r.delete('/marketplace/:id', asyncHandler(async (req, res) => {
  const listing = await Listing.findById(req.params.id);
  
  if (!listing) {
    return res.status(404).json({ error: { code: 'not_found', message: 'Listing not found' } });
  }
  
  // Delete images from Cloudinary if they exist
  if (listing.images && listing.images.length > 0) {
    for (const imageUrl of listing.images) {
      try {
        const publicId = extractPublicId(imageUrl);
        if (publicId) {
          console.log('[admin] Deleting image from Cloudinary:', publicId);
          await deleteImage(publicId);
          console.log('[admin] Cloudinary image deleted successfully');
        }
      } catch (cloudinaryError) {
        console.error('[admin] Failed to delete image from Cloudinary:', cloudinaryError);
        // Continue with listing deletion even if Cloudinary deletion fails
      }
    }
  }
  
  // Delete the listing from MongoDB
  await Listing.findByIdAndDelete(req.params.id);
  
  console.log('[admin] Marketplace listing deleted:', req.params.id);
  res.json({ 
    success: true, 
    message: 'Marketplace listing deleted successfully',
    deletedId: req.params.id 
  });
}));

export default r;
