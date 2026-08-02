// API router: composes all sub-routers under /api.
import loan from './loan.routes.js';
import { Router } from 'express';
import auth from './auth.routes.js';
import chat from './chat.routes.js';
import weather from './weather.routes.js';
import crops from './crops.routes.js';
import recommendations from './recommendations.routes.js';
import disease from './disease.routes.js';
import soil from './soil.routes.js';
import marketplace from './marketplace.routes.js';
import schemes from './schemes.routes.js';
import notifications from './notifications.routes.js';
import advisory from './advisory.routes.js';
import maps from './maps.routes.js';
import ai from './ai.routes.js';
import admin from './admin.routes.js';
import farms from './farms.routes.js';
import support from './support.routes.js';

const r = Router();

r.use('/auth', auth);
r.use('/chat', chat);
r.use('/weather', weather);
r.use('/crops', crops);
r.use('/recommendations', recommendations);
r.use('/disease', disease);
r.use('/soil', soil);
r.use('/loan', loan);
r.use('/marketplace', marketplace);
r.use('/schemes', schemes);
r.use('/notifications', notifications);
r.use('/advisory', advisory);
r.use('/maps', maps);
r.use('/ai', ai);
r.use('/admin', admin);
r.use('/farms', farms);
r.use('/support', support);

export default r;
