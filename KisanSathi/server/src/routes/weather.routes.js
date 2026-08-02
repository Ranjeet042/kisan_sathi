// Weather routes — public, throttled via the global limiter.

import { Router } from 'express';
import { getWeather } from '../services/weather.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { authRequired } from '../middleware/auth.middleware.js';
import { Notification } from '../models/Notification.js';
import { z } from 'zod';

const r = Router();
const qSchema = z.object({ lat: z.coerce.number(), lon: z.coerce.number() });

r.get('/current', asyncHandler(async (req, res) => {
  const { lat, lon } = qSchema.parse(req.query);
  const wx = await getWeather(lat, lon);
  res.json({ current: wx.current });
}));

r.get('/forecast', asyncHandler(async (req, res) => {
  const { lat, lon } = qSchema.parse(req.query);
  const wx = await getWeather(lat, lon);
  res.json({ forecast: wx.forecast });
}));

r.get('/', asyncHandler(async (req, res) => {
  const { lat, lon } = qSchema.parse(req.query);
  const wx = await getWeather(lat, lon);
  res.json(wx);
}));

// Weather alert route - requires authentication
r.post('/check-alerts', authRequired, asyncHandler(async (req, res) => {
  const { lat, lon } = qSchema.parse(req.body);
  const wx = await getWeather(lat, lon);
  const current = wx.current;
  
  let alerts = [];
  
  // Check for extreme weather conditions
  if (current.temp_c > 40) {
    alerts.push({
      type: 'weather',
      severity: 'warning',
      title: 'High Temperature Alert',
      body: `Temperature is ${current.temp_c}°C. Take precautions for your crops - ensure adequate irrigation and shade protection.`,
    });
  }
  
  if (current.precip_mm > 50) {
    alerts.push({
      type: 'weather',
      severity: 'critical',
      title: 'Heavy Rain Alert',
      body: `Heavy rainfall expected (${current.precip_mm}mm). Protect crops from waterlogging and consider drainage measures.`,
    });
  }
  
  if (current.wind_kph > 40) {
    alerts.push({
      type: 'weather',
      severity: 'warning',
      title: 'Strong Wind Alert',
      body: `Strong winds at ${current.wind_kph} km/h. Secure crops and consider windbreaks to prevent damage.`,
    });
  }
  
  if (current.humidity < 30) {
    alerts.push({
      type: 'weather',
      severity: 'info',
      title: 'Low Humidity Alert',
      body: `Low humidity at ${current.humidity}%. Monitor crops for drought stress and increase irrigation if needed.`,
    });
  }
  
  // Create notifications for alerts
  if (alerts.length > 0) {
    for (const alert of alerts) {
      await Notification.create({
        user: req.userId,
        type: 'weather',
        severity: alert.severity,
        title: alert.title,
        body: alert.body,
        data: { lat, lon, weather: current },
      });
    }
  }
  
  res.json({ alerts, weather: current });
}));

export default r;
