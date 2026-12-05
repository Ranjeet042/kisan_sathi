// Disease detection: in production, this hits the Python ML service for vision.
// In dev, we accept text symptoms and return an AI-generated diagnosis.

import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import path from 'path';
import { v4 as uuid } from 'uuid';
import { authRequired } from '../middleware/auth.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { diagnoseDisease, diagnoseDiseaseImage } from '../services/ai.service.js';
import { classifyDiseaseML, classifyLocalML, validateLeafML, recordUnverifiedSample } from '../services/ai/ml.client.js';
import { DiseaseReport } from '../models/DiseaseReport.js';
import { Notification } from '../models/Notification.js';
import { PendingTrainingImage } from '../models/PendingTrainingImage.js';
import { registerCropIfNew } from '../controllers/crop.controller.js';
import { isSupportedLang } from '../utils/languages.js';
import { uploadImage } from '../utils/cloudinary.js';

// Use memory storage for Cloudinary uploads
const upload = multer({ 
  storage: multer.memoryStorage(), 
  limits: { fileSize: 40 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    // Allow both image and video files
    const allowedMimes = [
      // Images
      'image/jpeg',
      'image/jpg', 
      'image/png',
      'image/webp',
      'image/gif',
      'image/bmp',
      'image/tiff',
      'image/x-icon',
      // Videos
      'video/mp4',
      'video/avi',
      'video/mov',
      'video/wmv',
      'video/webm'
    ];
    
    // Also check by extension if mime type is missing
    const allowedExtensions = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp', '.tiff', '.ico', '.mp4', '.avi', '.mov', '.wmv', '.webm'];
    const fileExtension = file.originalname ? file.originalname.toLowerCase().substring(file.originalname.lastIndexOf('.')) : '';
    
    if (allowedMimes.includes(file.mimetype) || allowedExtensions.includes(fileExtension)) {
      cb(null, true);
    } else {
      console.log('[disease] File rejected:', { mimetype: file.mimetype, originalname: file.originalname, extension: fileExtension });
      cb(new Error('Invalid file type. Only image files (JPEG, PNG, WebP, GIF, BMP) and video files (MP4, AVI, MOV, WMV) are allowed.'), false);
    }
  }
});

// Server-side cooldown: belt-and-braces against rapid repeated diagnosis calls
const DIAGNOSIS_COOLDOWN_MS = Number(process.env.DIAGNOSIS_COOLDOWN_MS || 4000);
const lastDiagnosisAt = new Map(); // userId -> timestamp

function checkCooldown(userId) {
  const last = lastDiagnosisAt.get(userId);
  const now = Date.now();
  if (last && now - last < DIAGNOSIS_COOLDOWN_MS) {
    return Math.ceil((DIAGNOSIS_COOLDOWN_MS - (now - last)) / 1000);
  }
  lastDiagnosisAt.set(userId, now);
  return 0;
}

// Dynamic crop registration now lives in controllers/crop.controller.js
// (registerCropIfNew) — it's confidence-gated (spec item 5: only >=85%
// AI-identified crops get auto-created) and properly slugified/deduped,
// unlike creating a crop row on every single diagnosis regardless of
// confidence, which would let a single typo or a low-confidence guess
// pollute the catalog.

const r = Router();

const textSchema = z.object({
  cropSlug: z.string(),
  symptoms: z.string().min(3).max(1000),
  language: z.string().refine(isSupportedLang).optional().default('en'),
  lat: z.coerce.number().optional(),
  lon: z.coerce.number().optional(),
});

r.post('/diagnose', authRequired, asyncHandler(async (req, res) => {
  const cooldownSec = checkCooldown(req.userId);
  if (cooldownSec > 0) {
    return res.status(429).json({
      error: { code: 'cooldown', message: `Please wait ${cooldownSec}s before requesting another diagnosis.` },
    });
  }
  const input = textSchema.parse(req.body);
  let result;
  try {
    result = await diagnoseDisease(input);
  } catch (err) {
    console.error('[disease] text diagnosis failed, returning degraded advice:', err?.message || err);
    result = {
      disease: 'unknown',
      confidence: 0,
      chemical: [],
      organic: [],
      prevention: ['AI service unavailable — please try again shortly, or consult your local Krishi Vigyan Kendra / extension officer.'],
    };
  }

  // Auto-correct & store crop in DB — only registers a NEW crop when the AI
  // identified it with >=85% confidence; otherwise this is a no-op (crop
  // already exists, or confidence too low to trust the name).
  const finalCropSlug = result?.cropSlug || input.cropSlug;
  const finalCropName = result?.detectedCropName || input.cropSlug;
  await registerCropIfNew(result?.detectedCropName || input.cropSlug, { confidence: result?.confidence || 0 });

  const report = await DiseaseReport.create({
    user: req.userId,
    cropSlug: finalCropSlug,
    diagnosis: {
      disease: result.disease || 'unknown',
      confidence: Number(result.confidence || 0),
      symptoms: input.symptoms.split(/[,;.\n]/).map((s) => s.trim()).filter(Boolean).slice(0, 10),
    },
    treatments: {
      chemical: result.chemical || [],
      organic: result.organic || [],
      prevention: result.prevention || [],
    },
    location: { lat: input.lat, lon: input.lon },
  });

  // Create notification for disease diagnosis
  await Notification.create({
    user: req.userId,
    type: 'disease',
    severity: result.confidence >= 0.7 ? 'warning' : 'info',
    title: `Disease Detected: ${result.disease || 'Unknown'}`,
    body: `Crop: ${finalCropName}. Confidence: ${Math.round((result.confidence || 0) * 100)}%. ${result.chemical?.length || 0} chemical treatments available.`,
    data: { reportId: report._id, cropSlug: finalCropSlug, disease: result.disease },
  });

  // Return formatted payload with cropName & full diagnosis structure for UI
  const formattedResult = {
    ...result,
    cropName: finalCropName,
    cropSlug: finalCropSlug,
  };

  res.json({ report, result: formattedResult });
}));

r.post(
  '/upload',
  authRequired,
  upload.single('image'),
  asyncHandler(async (req, res) => {
    if (!req.file) return res.status(400).json({ error: { code: 'no_file', message: 'Image file required' } });

    const cooldownSec = checkCooldown(req.userId);
    if (cooldownSec > 0) {
      return res.status(429).json({
        error: { code: 'cooldown', message: `Please wait ${cooldownSec}s before requesting another diagnosis.` },
      });
    }

    const imageBuffer = req.file.buffer;
    const body = textSchema.partial({ symptoms: true }).parse({
      ...req.body,
      symptoms: req.body.symptoms || 'Leaf spots, yellowing, wilting',
    });

    let validated;
    try {
      // ML validation for quality check - works for both images and videos
      // Videos will be processed frame-by-frame by the ML service
      validated = await validateLeafML(imageBuffer, req.file.originalname, req.file.mimetype);
    } catch (validateErr) {
      // Check if validation failed due to invalid/non-agricultural content
      const errorMessage = validateErr?.message || validateErr?.response?.data?.detail || String(validateErr);
      
      // If ML service explicitly rejected the image as invalid/non-agricultural, return error to user
      if (errorMessage.includes('Invalid') || errorMessage.includes('not a valid') || 
          errorMessage.includes('no plant') || errorMessage.includes('no leaf') ||
          errorMessage.includes('unrelated') || errorMessage.includes('not agricultural') ||
          validateErr?.response?.status === 422) {
        console.error('[disease] Invalid image rejected by ML validation:', errorMessage);
        return res.status(422).json({
          error: 'Invalid image',
          message: 'The uploaded image is not a valid agricultural image. Please upload a clear photo of a plant, leaf, fruit, or vegetable.',
          detail: errorMessage
        });
      }
      
      // If ML service is down (network error), proceed with original file
      // This ensures the system remains resilient even if ML service is down
      console.warn('[disease] ML validation failed (service down), proceeding with original file:', errorMessage);
      validated = null; 
    }
    
    // For videos, use original buffer as ML service handles frame extraction
    // For images, use cropped version if validation succeeded
    const isVideo = req.file.mimetype.startsWith('video/');
    const visionImageBase64 = isVideo ? imageBuffer.toString('base64') : (validated ? validated.croppedImageBase64 : imageBuffer.toString('base64'));
    const visionMimeType = isVideo ? req.file.mimetype : (validated ? validated.mimeType : req.file.mimetype);

    // --- STEP 1: Local ML Classifier Check ---
    const LOCAL_CONFIDENCE_THRESHOLD = 0.70; // 70% threshold as per local-first architecture
    let localResult = null;
    try {
      localResult = await classifyLocalML(imageBuffer, req.file.originalname, req.file.mimetype);
    } catch (err) {
      console.warn('[disease] local classifier unavailable, will use vision fallback:', err?.message || err);
    }

    const localIsTrustworthy = localResult?.modelReady && localResult.confidence >= LOCAL_CONFIDENCE_THRESHOLD;

    let result;
    let diagnosisSource = 'local';
    
    if (localIsTrustworthy) {
      // --- STEP 2a: Confident Local ML Case (Primary Path) ---
      console.log(`[disease] local classifier confident (${(localResult.confidence * 100).toFixed(0)}% >= ${LOCAL_CONFIDENCE_THRESHOLD * 100}%) — using text-only for remedies (no vision AI call)`);
      diagnosisSource = 'local';
      const enrichedSymptoms = `${body.symptoms}\nLocal PyTorch classifier detected "${localResult.disease}" with ${(localResult.confidence * 100).toFixed(0)}% confidence (high — trusted as the primary finding).`;
      try {
        result = await diagnoseDisease({ ...body, symptoms: enrichedSymptoms });
        result.disease = result.disease || localResult.disease;
        result.confidence = localResult.confidence; // Use local classifier confidence
        result.detectedCropName = result.detectedCropName || body.cropSlug;
        result.cropSlug = result.cropSlug || body.cropSlug;
      } catch (err) {
        result = { 
          disease: localResult.disease, 
          confidence: localResult.confidence,
          detectedCropName: body.cropSlug,
          cropSlug: body.cropSlug,
          healthVerdict: 'Requires attention',
          about: 'Local ML classifier detected this disease. Detailed analysis unavailable.',
          outlookIfUntreated: 'May affect crop yield if not treated.',
          chemical: [],
          organic: [],
          prevention: []
        };
      }
    } else {
      // --- STEP 2b: Secondary Path - Vision AI for low confidence (<70%) ---
      console.log(`[disease] local classifier ${localResult ? `low-confidence (${(localResult.confidence * 100).toFixed(0)}%)` : 'unavailable'} — falling back to vision AI`);
      diagnosisSource = 'vision-fallback';
      try {
        result = await diagnoseDiseaseImage({
          imageBase64: visionImageBase64,
          mimeType: visionMimeType,
          cropSlug: body.cropSlug,
          symptoms: body.symptoms,
          language: body.language,
        });
      } catch (visionErr) {
        console.error('[disease] vision diagnosis failed on every configured provider:', visionErr?.message || visionErr);
        let mlResult = localResult?.disease ? localResult : null;
        if (!mlResult) {
          try {
            mlResult = await classifyDiseaseML(imageBuffer, req.file.originalname, req.file.mimetype);
          } catch { /* heuristic classifier fallback */ }
        }

        const enrichedSymptoms = mlResult
          ? `${body.symptoms}\nLocal image classifier detected: possible "${mlResult.disease}" based on ${(mlResult.signals || []).join('; ') || 'basic visual patterns'}.`
          : body.symptoms;

        try {
          result = await diagnoseDisease({ ...body, symptoms: enrichedSymptoms });
        } catch (err) {
          if (!mlResult) throw err;
          result = mlResult;
        }
      }
    }

    // Normalized Crop persistence in Database — only auto-creates a NEW
    // crop when the AI identified it with >=85% confidence (spec item 5).
    const finalCropSlug = result?.cropSlug || body.cropSlug;
    const finalCropName = result?.detectedCropName || body.cropSlug;
    await registerCropIfNew(result?.detectedCropName || body.cropSlug, { confidence: result?.confidence || 0 });

    // Upload image to Cloudinary
    let cloudinaryUrl;
    try {
      cloudinaryUrl = await uploadImage(imageBuffer, 'kisansathi/disease-diagnosis');
      console.log('[disease] Image uploaded to Cloudinary:', cloudinaryUrl);
    } catch (uploadError) {
      console.error('[disease] Cloudinary upload failed:', uploadError);
      cloudinaryUrl = null;
    }

    const report = await DiseaseReport.create({
      user: req.userId,
      cropSlug: finalCropSlug,
      imageUrl: cloudinaryUrl,
      diagnosis: {
        disease: result.disease || 'unknown',
        confidence: Number(result.confidence || 0),
        symptoms: (result.signals && result.signals.length) ? result.signals : body.symptoms.split(/[,;.\n]/).map((s) => s.trim()).filter(Boolean).slice(0, 10),
      },
      treatments: {
        chemical: result.chemical || [],
        organic: result.organic || [],
        prevention: result.prevention || [],
      },
      location: { lat: body.lat, lon: body.lon },
    });

    // Save high-confidence AI diagnosis for training dataset
    // Only save if:
    // 1. AI (Gemini/OpenRouter) confidence > 85% for quality training data
    // 2. Diagnosis came from vision AI (not local ML)
    // 3. Local ML was NOT confident (this is new/unknown data for local model)
    // This ensures we only save data that will improve the local ML model
    const AI_CONFIDENCE_THRESHOLD = 0.85;
    const isHighConfidenceAI = result?.confidence >= AI_CONFIDENCE_THRESHOLD && diagnosisSource === 'vision-fallback';
    const isLocalMLUncertain = !localResult || localResult.confidence < LOCAL_CONFIDENCE_THRESHOLD;
    
    if (cloudinaryUrl && isHighConfidenceAI && isLocalMLUncertain) {
      try {
        // Save to MongoDB for admin review
        await PendingTrainingImage.create({
          user: req.userId,
          imageUrl: cloudinaryUrl,
          originalFilename: req.file.originalname,
          mimeType: req.file.mimetype,
          fileSize: req.file.size,
          cropSlug: finalCropSlug,
          diagnosis: result.disease || 'unknown',
          confidence: result.confidence || 0,
          source: diagnosisSource,
          suggestedClass: result.disease || 'unknown',
          status: 'pending_training',
        });
        console.log('[disease] High-confidence AI diagnosis saved for admin review (local ML uncertain):', cloudinaryUrl, 'confidence:', result?.confidence);
        
        // Also send to ML service unverified dataset for automatic training pipeline
        // This uses the existing recordUnverifiedSample function
        try {
          const mlRecordResult = await recordUnverifiedSample({
            fileBuffer: imageBuffer,
            filename: req.file.originalname,
            mimetype: req.file.mimetype,
            crop: finalCropSlug,
            disease: result.disease || 'unknown',
            confidence: result.confidence || 0,
            source: diagnosisSource
          });
          console.log('[disease] ML service unverified dataset recording:', mlRecordResult);
        } catch (mlRecordError) {
          console.warn('[disease] Failed to record to ML unverified dataset:', mlRecordError?.message || mlRecordError);
          // Don't fail the request if ML recording fails
        }
      } catch (saveError) {
        console.warn('[disease] Failed to save pending training image:', saveError?.message || saveError);
      }
    } else {
      console.log('[disease] Not saving to training dataset - conditions not met:', {
        hasCloudinaryUrl: !!cloudinaryUrl,
        isHighConfidenceAI,
        isLocalMLUncertain,
        diagnosisSource,
        aiConfidence: result?.confidence,
        localConfidence: localResult?.confidence
      });
    }

    // Create notification for disease diagnosis
    await Notification.create({
      user: req.userId,
      type: 'disease',
      severity: result.confidence >= 0.7 ? 'warning' : 'info',
      title: `Disease Detected: ${result.disease || 'Unknown'}`,
      body: `Crop: ${finalCropName}. Confidence: ${Math.round((result.confidence || 0) * 100)}%. ${result.chemical?.length || 0} chemical treatments available.`,
      data: { reportId: report._id, cropSlug: finalCropSlug, disease: result.disease },
    });

    // Pass enriched response to Frontend
    const formattedResult = {
      ...result,
      cropName: finalCropName,
      cropSlug: finalCropSlug,
    };

    res.json({ report, result: formattedResult });
  }),
);

r.get('/history', authRequired, asyncHandler(async (req, res) => {
  const reports = await DiseaseReport.find({ user: req.userId }).sort({ createdAt: -1 }).limit(50).lean();
  res.json({ reports });
}));

export default r;