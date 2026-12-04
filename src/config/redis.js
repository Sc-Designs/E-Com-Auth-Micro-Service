import Redis from 'ioredis';

import logger from '../utils/logger.js';
import { env } from './keys.js';

const redisClient = new Redis({
  host: env.REDIS_HOST,
  port: env.REDIS_PORT,
  password: env.REDIS_PASSWORD,

  // Stop retrying indefinitely when Redis is unavailable.
  retryStrategy(times) {
    if (times > 5) {
      logger.error('[REDIS] Maximum reconnection attempts reached.');
      return null;
    }

    return Math.min(times * 500, 3000);
  },

  // Fail requests rather than queueing commands indefinitely.
  maxRetriesPerRequest: 1,
});

redisClient.on('connect', () => {
  logger.info('[REDIS] Connecting...');
});

redisClient.on('ready', () => {
  logger.info('[REDIS] Redis connection ready.');
});

redisClient.on('error', (error) => {
  logger.error('[REDIS] Connection error', {
    message: error.message,
  });
});

redisClient.on('close', () => {
  logger.warn('[REDIS] Connection closed.');
});

redisClient.on('reconnecting', (delay) => {
  logger.warn(`[REDIS] Reconnecting in ${delay}ms.`);
});

redisClient.on('end', () => {
  logger.warn('[REDIS] Redis client permanently ended.', {
    status: redisClient.status,
  });
});

export default redisClient;
