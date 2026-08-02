// Chat routes.

import { Router } from 'express';
import { authRequired } from '../middleware/auth.middleware.js';
import { chatLimiter } from '../middleware/rateLimit.middleware.js';
import * as ctrl from '../controllers/chat.controller.js';

const r = Router();
r.use(authRequired, chatLimiter);
r.post('/', ctrl.send);
r.get('/history', ctrl.history);
r.get('/sessions/:id', ctrl.getSession);
r.delete('/sessions/:id', ctrl.deleteSession);
export default r;
