import jwt from 'jsonwebtoken';

import { env } from '../config/keys.js';
import redisClient from '../config/redis.js';
import logger from '../utils/logger.js';
import userFinder from '../utils/userFinder.js';

const authMiddleware = async (req, res, next) => {
  try {
    let token = null;

    // 🧠 Safely extract from header or cookie
    if (req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1]?.trim();
    } else if (req.cookies?.authToken) {
      token = req.cookies.authToken?.trim();
    }

    if (!token) {
      return res.status(401).json({ error: 'Unauthorized: Token missing' });
    }

    // 🧠 Check if token is blacklisted in Redis
    const blacklisted = await redisClient.get(token);
    if (blacklisted) {
      logger.warn('Blacklisted token access attempt');
      return res.status(401).json({ error: 'Token is blacklisted' });
    }

    // ✅ Verify token safely
    let decoded;
    try {
      decoded = jwt.verify(token, env.JWT_SECRET);
    } catch (err) {
      logger.error('JWT Verification Failed:', err);
      return res.status(401).json({ error: 'Invalid or expired token' });
    }

    const user = await userFinder('_id', decoded.id, false, true);

    if (!user) {
      logger.warn('User not found for provided token');
      return res.status(404).json({ error: 'User not found' });
    }

    req.token = token;
    req.user = user;
    next();
  } catch (error) {
    logger.error('Authentication Middleware Error:', error);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
};

export default authMiddleware;
