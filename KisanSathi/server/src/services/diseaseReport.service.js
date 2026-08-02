// Persisting a diagnosis. The text-symptom and photo/video diagnosis routes
// both store the same DiseaseReport shape and raise the same farmer-facing
// notification, so the write lives here once.

import { DiseaseReport } from '../models/DiseaseReport.js';
import { Notification } from '../models/Notification.js';

export function parseSymptoms(text) {
  return String(text || '')
    .split(/[,;.\n]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 10);
}

export async function saveDiagnosis({ userId, cropSlug, cropName, imageUrl, symptoms, result, location }) {
  const report = await DiseaseReport.create({
    user: userId,
    cropSlug,
    ...(imageUrl !== undefined ? { imageUrl } : {}),
    diagnosis: {
      disease: result.disease || 'unknown',
      confidence: Number(result.confidence || 0),
      symptoms,
    },
    treatments: {
      chemical: result.chemical || [],
      organic: result.organic || [],
      prevention: result.prevention || [],
    },
    location,
  });

  await Notification.create({
    user: userId,
    type: 'disease',
    severity: result.confidence >= 0.7 ? 'warning' : 'info',
    title: `Disease Detected: ${result.disease || 'Unknown'}`,
    body: `Crop: ${cropName}. Confidence: ${Math.round((result.confidence || 0) * 100)}%. ${result.chemical?.length || 0} chemical treatments available.`,
    data: { reportId: report._id, cropSlug, disease: result.disease },
  });

  return report;
}
