// Schedules: small set of periodic jobs (weather alert generation, market
// refresh, ML retraining). Intentionally simple — no need for BullMQ at this scale.

import { config } from '../config/env.js';
import axios from 'axios';
import { PendingTrainingImage } from '../models/PendingTrainingImage.js';

let timers = [];

export function startSchedulers() {
  // The weather alert sweep runs every 30 minutes when the server is up.
  // It walks users with farm coordinates and pushes a notification if a
  // rain/heatwave/frost threshold is crossed.
  const weatherTimer = setInterval(() => {
    import('./weather.service.js')
      .then(({ runWeatherAlertSweep }) => runWeatherAlertSweep())
      // eslint-disable-next-line no-console
      .catch((err) => console.error('[scheduler] weather alert sweep failed:', err?.message || err));
  }, 30 * 60_000);
  timers.push(weatherTimer);

  // Monthly ML model retraining - use recursive setTimeout for better control
  const scheduleMonthlyRetraining = () => {
    // Use 1 hour for testing, change to 30 days for production
    const delay = 60 * 60 * 1000; // 1 hour for testing
    
    const monthlyTimer = setTimeout(() => {
      // eslint-disable-next-line no-console
      runMonthlyRetraining().catch((err) => console.error('[scheduler] monthly retraining failed:', err?.message || err));
      // Schedule next run
      scheduleMonthlyRetraining();
    }, delay);
    
    timers.push(monthlyTimer);
  };
  
  scheduleMonthlyRetraining();
  
  // eslint-disable-next-line no-console
  console.log(`[scheduler] ${timers.length} job(s) scheduled in ${config.env} (including monthly ML retraining)`);
}

async function runMonthlyRetraining() {
  try {
    // eslint-disable-next-line no-console
    console.log('[scheduler] Starting monthly ML model retraining...');
    
    // Get approved training images from MongoDB with Cloudinary URLs
    const approvedImages = await PendingTrainingImage.find({ 
      status: 'approved',
      imageUrl: { $exists: true, $ne: null }
    }).select('imageUrl cropSlug diagnosis suggestedClass confidence').lean();

    if (approvedImages.length === 0) {
      // eslint-disable-next-line no-console
      console.log('[scheduler] No approved training images found, skipping retraining');
      return;
    }

    const response = await axios.post(`${config.ML_SERVICE_URL}/api/disease/retrain`, {
      images: approvedImages.map(img => ({
        imageUrl: img.imageUrl,
        cropSlug: img.cropSlug,
        diagnosis: img.suggestedClass || img.diagnosis,
        confidence: img.confidence,
      })),
      timeout: 1800000, // 30 minutes timeout
    });
    
    // Mark images as trained if training was successful
    if (response.data.status === 'success') {
      await PendingTrainingImage.updateMany(
        { status: 'approved', imageUrl: { $in: approvedImages.map(img => img.imageUrl) } },
        { status: 'added_to_dataset', reviewedAt: new Date() }
      );
    }
    
    // eslint-disable-next-line no-console
    console.log('[scheduler] Monthly ML retraining completed:', response.data);
    
    // Create notification for admins about retraining completion
    // (This would require admin user IDs - simplified for now)
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('[scheduler] Monthly ML retraining failed:', err?.message || err);
  }
}

export function stopSchedulers() {
  timers.forEach(timer => {
    clearInterval(timer);
    clearTimeout(timer);
  });
  timers = [];
}
