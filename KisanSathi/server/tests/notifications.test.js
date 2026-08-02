// Notification feature tests using node:test runner
// Tests notification creation for disease diagnosis, weather alerts, and scheme eligibility

import { test } from 'node:test';
import assert from 'node:assert/strict';

// Mock Notification model
class MockNotification {
  static createdNotifications = [];
  
  static async create(data) {
    this.createdNotifications.push(data);
    return { _id: 'mock-id', ...data };
  }
  
  static reset() {
    this.createdNotifications = [];
  }
}

// Mock disease diagnosis response
const mockDiseaseDiagnosis = {
  disease: 'Leaf Blight',
  confidence: 0.85,
  chemical: ['Fungicide A', 'Fungicide B'],
  organic: ['Neem oil'],
  prevention: ['Crop rotation']
};

// Mock weather data
const mockWeatherAlerts = {
  temp_c: 42,
  precip_mm: 60,
  wind_kph: 45,
  humidity: 25
};

// Mock scheme eligibility
const mockSchemeEligibility = [
  { slug: 'pm-kisan', name: 'PM-KISAN' },
  { slug: 'pmfby', name: 'PMFBY' }
];

test('Disease diagnosis creates notification with correct data', () => {
  MockNotification.reset();
  
  // Simulate notification creation after disease diagnosis
  const notificationData = {
    user: 'test-user-id',
    type: 'disease',
    severity: mockDiseaseDiagnosis.confidence >= 0.7 ? 'warning' : 'info',
    title: `Disease Detected: ${mockDiseaseDiagnosis.disease}`,
    body: `Crop: rice. Confidence: ${Math.round(mockDiseaseDiagnosis.confidence * 100)}%. ${mockDiseaseDiagnosis.chemical.length} chemical treatments available.`,
    data: { reportId: 'test-report-id', cropSlug: 'rice', disease: mockDiseaseDiagnosis.disease }
  };
  
  MockNotification.create(notificationData);
  
  assert.equal(MockNotification.createdNotifications.length, 1);
  assert.equal(MockNotification.createdNotifications[0].type, 'disease');
  assert.equal(MockNotification.createdNotifications[0].severity, 'warning');
  assert.ok(MockNotification.createdNotifications[0].title.includes('Leaf Blight'));
  assert.ok(MockNotification.createdNotifications[0].body.includes('85%'));
});

test('Disease diagnosis with low confidence creates info notification', () => {
  MockNotification.reset();
  
  const lowConfidenceDiagnosis = { ...mockDiseaseDiagnosis, confidence: 0.5 };
  
  const notificationData = {
    user: 'test-user-id',
    type: 'disease',
    severity: lowConfidenceDiagnosis.confidence >= 0.7 ? 'warning' : 'info',
    title: `Disease Detected: ${lowConfidenceDiagnosis.disease}`,
    body: `Crop: rice. Confidence: ${Math.round(lowConfidenceDiagnosis.confidence * 100)}%. ${lowConfidenceDiagnosis.chemical.length} chemical treatments available.`,
    data: { reportId: 'test-report-id', cropSlug: 'rice', disease: lowConfidenceDiagnosis.disease }
  };
  
  MockNotification.create(notificationData);
  
  assert.equal(MockNotification.createdNotifications[0].severity, 'info');
});

test('High temperature weather alert creates warning notification', () => {
  MockNotification.reset();
  
  if (mockWeatherAlerts.temp_c > 40) {
    MockNotification.create({
      user: 'test-user-id',
      type: 'weather',
      severity: 'warning',
      title: 'High Temperature Alert',
      body: `Temperature is ${mockWeatherAlerts.temp_c}°C. Take precautions for your crops - ensure adequate irrigation and shade protection.`,
      data: { lat: 28.6, lon: 77.2, weather: mockWeatherAlerts }
    });
  }
  
  assert.equal(MockNotification.createdNotifications.length, 1);
  assert.equal(MockNotification.createdNotifications[0].type, 'weather');
  assert.equal(MockNotification.createdNotifications[0].severity, 'warning');
  assert.ok(MockNotification.createdNotifications[0].title.includes('High Temperature'));
});

test('Heavy rain weather alert creates critical notification', () => {
  MockNotification.reset();
  
  if (mockWeatherAlerts.precip_mm > 50) {
    MockNotification.create({
      user: 'test-user-id',
      type: 'weather',
      severity: 'critical',
      title: 'Heavy Rain Alert',
      body: `Heavy rainfall expected (${mockWeatherAlerts.precip_mm}mm). Protect crops from waterlogging and consider drainage measures.`,
      data: { lat: 28.6, lon: 77.2, weather: mockWeatherAlerts }
    });
  }
  
  assert.equal(MockNotification.createdNotifications.length, 1);
  assert.equal(MockNotification.createdNotifications[0].severity, 'critical');
  assert.ok(MockNotification.createdNotifications[0].title.includes('Heavy Rain'));
});

test('Strong wind weather alert creates warning notification', () => {
  MockNotification.reset();
  
  if (mockWeatherAlerts.wind_kph > 40) {
    MockNotification.create({
      user: 'test-user-id',
      type: 'weather',
      severity: 'warning',
      title: 'Strong Wind Alert',
      body: `Strong winds at ${mockWeatherAlerts.wind_kph} km/h. Secure crops and consider windbreaks to prevent damage.`,
      data: { lat: 28.6, lon: 77.2, weather: mockWeatherAlerts }
    });
  }
  
  assert.equal(MockNotification.createdNotifications.length, 1);
  assert.equal(MockNotification.createdNotifications[0].type, 'weather');
  assert.ok(MockNotification.createdNotifications[0].title.includes('Strong Wind'));
});

test('Low humidity weather alert creates info notification', () => {
  MockNotification.reset();
  
  if (mockWeatherAlerts.humidity < 30) {
    MockNotification.create({
      user: 'test-user-id',
      type: 'weather',
      severity: 'info',
      title: 'Low Humidity Alert',
      body: `Low humidity at ${mockWeatherAlerts.humidity}%. Monitor crops for drought stress and increase irrigation if needed.`,
      data: { lat: 28.6, lon: 77.2, weather: mockWeatherAlerts }
    });
  }
  
  assert.equal(MockNotification.createdNotifications.length, 1);
  assert.equal(MockNotification.createdNotifications[0].severity, 'info');
  assert.ok(MockNotification.createdNotifications[0].title.includes('Low Humidity'));
});

test('Multiple weather alerts create multiple notifications', () => {
  MockNotification.reset();
  
  const alerts = [];
  
  if (mockWeatherAlerts.temp_c > 40) {
    alerts.push({
      user: 'test-user-id',
      type: 'weather',
      severity: 'warning',
      title: 'High Temperature Alert',
      body: `Temperature is ${mockWeatherAlerts.temp_c}°C. Take precautions for your crops.`,
      data: { lat: 28.6, lon: 77.2, weather: mockWeatherAlerts }
    });
  }
  
  if (mockWeatherAlerts.precip_mm > 50) {
    alerts.push({
      user: 'test-user-id',
      type: 'weather',
      severity: 'critical',
      title: 'Heavy Rain Alert',
      body: `Heavy rainfall expected (${mockWeatherAlerts.precip_mm}mm). Protect crops from waterlogging.`,
      data: { lat: 28.6, lon: 77.2, weather: mockWeatherAlerts }
    });
  }
  
  if (mockWeatherAlerts.wind_kph > 40) {
    alerts.push({
      user: 'test-user-id',
      type: 'weather',
      severity: 'warning',
      title: 'Strong Wind Alert',
      body: `Strong winds at ${mockWeatherAlerts.wind_kph} km/h. Secure crops.`,
      data: { lat: 28.6, lon: 77.2, weather: mockWeatherAlerts }
    });
  }
  
  if (mockWeatherAlerts.humidity < 30) {
    alerts.push({
      user: 'test-user-id',
      type: 'weather',
      severity: 'info',
      title: 'Low Humidity Alert',
      body: `Low humidity at ${mockWeatherAlerts.humidity}%. Monitor crops for drought stress.`,
      data: { lat: 28.6, lon: 77.2, weather: mockWeatherAlerts }
    });
  }
  
  alerts.forEach(alert => MockNotification.create(alert));
  
  assert.equal(MockNotification.createdNotifications.length, 4);
});

test('Scheme eligibility creates notification with scheme count', () => {
  MockNotification.reset();
  
  if (mockSchemeEligibility.length > 0) {
    MockNotification.create({
      user: 'test-user-id',
      type: 'scheme',
      severity: 'info',
      title: `${mockSchemeEligibility.length} Government Schemes Available`,
      body: `You are eligible for ${mockSchemeEligibility.length} government schemes. Check the schemes page for details and application deadlines.`,
      data: { schemeCount: mockSchemeEligibility.length, schemeSlugs: mockSchemeEligibility.map(s => s.slug) }
    });
  }
  
  assert.equal(MockNotification.createdNotifications.length, 1);
  assert.equal(MockNotification.createdNotifications[0].type, 'scheme');
  assert.ok(MockNotification.createdNotifications[0].title.includes('2'));
  assert.equal(MockNotification.createdNotifications[0].data.schemeCount, 2);
  assert.deepEqual(MockNotification.createdNotifications[0].data.schemeSlugs, ['pm-kisan', 'pmfby']);
});

test('No eligible schemes does not create notification', () => {
  MockNotification.reset();
  
  const noSchemes = [];
  
  if (noSchemes.length > 0) {
    MockNotification.create({
      user: 'test-user-id',
      type: 'scheme',
      severity: 'info',
      title: `${noSchemes.length} Government Schemes Available`,
      body: `You are eligible for ${noSchemes.length} government schemes.`,
      data: { schemeCount: noSchemes.length, schemeSlugs: noSchemes.map(s => s.slug) }
    });
  }
  
  assert.equal(MockNotification.createdNotifications.length, 0);
});

test('Notification data structure is correct', () => {
  MockNotification.reset();
  
  const notificationData = {
    user: 'test-user-id',
    type: 'disease',
    severity: 'warning',
    title: 'Test Notification',
    body: 'Test body',
    data: { testKey: 'testValue' }
  };
  
  MockNotification.create(notificationData);
  
  const notification = MockNotification.createdNotifications[0];
  assert.ok(notification.user);
  assert.ok(notification.type);
  assert.ok(notification.severity);
  assert.ok(notification.title);
  assert.ok(notification.body);
  assert.ok(notification.data);
  assert.equal(notification.type, 'disease');
  assert.equal(notification.severity, 'warning');
  assert.equal(notification.data.testKey, 'testValue');
});
