// Client for the Python FastAPI ML service (server/../ml). Handles yield
// prediction (trained RandomForest) and a first-pass disease photo screen.
// Both callers fall back to the LLM-based heuristics in ai.service.js when
// this service is unreachable, so the app keeps working if ml/ isn't running.

import axios from 'axios';
import FormData from 'form-data';
import { config } from '../../config/env.js';

const client = axios.create({ baseURL: config.ML_SERVICE_URL, timeout: 10_000 });

export async function predictYieldML({
  cropCategory, soilType, season, temperatureC, rainfallMm, humidity, waterAvailability, areaHectares, baseYieldTonsPerHa,
}) {
  const { data } = await client.post('/predict/yield', {
    cropCategory, soilType, season, temperatureC, rainfallMm, humidity,
    waterAvailability, areaHectares, baseYieldTonsPerHa,
  });
  return data; // { tonsPerHa, totalTons, confidence, modelVersion }
}

export async function classifyDiseaseML(fileBuffer, filename, mimetype) {
  const form = new FormData();
  form.append('image', fileBuffer, { filename: filename || 'leaf.jpg', contentType: mimetype || 'image/jpeg' });
  const { data } = await client.post('/disease/classify', form, { headers: form.getHeaders() });
  return data; // { disease, confidence, signals, chemical, organic, prevention, modelVersion }
}

// Primary diagnosis path: local YOLO gate + local PyTorch EfficientNet
// classifier only — never talks to Gemini/Groq/OpenRouter. The caller
// decides, based on `confidence`/`modelReady`, whether to trust this result
// directly (high confidence) or fall back to a vision AI (low confidence,
// or the classifier hasn't been trained yet).
export async function classifyLocalML(fileBuffer, filename, mimetype) {
  const form = new FormData();
  form.append('file', fileBuffer, { filename: filename || 'upload', contentType: mimetype || 'application/octet-stream' });
  const { data } = await client.post('/disease/classify-local', form, { headers: form.getHeaders(), timeout: 30_000 });
  return data; // { disease, confidence, topK, modelReady, detection }
}

// Gatekeeper for the disease-photo flow: runs YOLO leaf/plant detection +
// unwanted-object rejection + noise-cropping (spec items 1 & 2), *without*
// requiring the fine-tuned EfficientNet classifier. Throws (with a 422 from
// the ML service) if the photo/video isn't a valid, clear crop shot — the
// caller should surface err.response.data.detail directly to the farmer.
export async function validateLeafML(fileBuffer, filename, mimetype) {
  const form = new FormData();
  form.append('file', fileBuffer, { filename: filename || 'upload', contentType: mimetype || 'application/octet-stream' });
  const { data } = await client.post('/disease/validate', form, { headers: form.getHeaders(), timeout: 30_000 });
  return data; // { valid, detection, croppedImageBase64, mimeType }
}

export async function mlHealthy() {
  try {
    await client.get('/healthz', { timeout: 3000 });
    return true;
  } catch (err) {
    // eslint-disable-next-line no-console
    console.warn('[ml] health check failed:', err?.message || err);
    return false;
  }
}

// Active-learning capture (spec item 4): saves a high-confidence
// fallback-AI diagnosis (image + label) into artifacts/unverified_dataset/
// for monthly review + batch retraining. Callers should NOT await this on
// the critical response path — fire it and move on, a slow/failed save
// here must never delay or break the farmer's diagnosis response.
export async function recordUnverifiedSample({ fileBuffer, filename, mimetype, crop, disease, confidence, source }) {
  const form = new FormData();
  form.append('file', fileBuffer, { filename: filename || 'sample.jpg', contentType: mimetype || 'image/jpeg' });
  form.append('crop', crop || 'unknown');
  form.append('disease', disease || 'unknown');
  form.append('confidence', String(confidence ?? 0));
  form.append('source', source || 'unknown');
  const { data } = await client.post('/dataset/record', form, { headers: form.getHeaders(), timeout: 15_000 });
  return data; // { saved, path } or { saved: false, reason }
}
