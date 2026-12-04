import mongoose from 'mongoose';

import logger from '../utils/logger.js';
import { env } from './keys.js';

/* =========================================
   1. CONFIGURATION
========================================= */

const MAX_CONNECTION_ATTEMPTS = 5;

const INITIAL_RETRY_DELAY = 1000;
const MAX_RETRY_DELAY = 15000;

const MONGO_URI = env.MONGO_URI;

const mongoOptions = {
  maxPoolSize: 10,
  minPoolSize: 0,

  maxConnecting: 2,
  maxIdleTimeMS: 60000,

  serverSelectionTimeoutMS: 5000,
  connectTimeoutMS: 10000,

  socketTimeoutMS: 45000,

  waitQueueTimeoutMS: 5000,
};

/* =========================================
   2. STATE MANAGEMENT
========================================= */

let connectionPromise = null;
let shutdownRequested = false;

/* =========================================
   3. CONNECTION STATUS
========================================= */

export const isMongoConnected = () => {
  return mongoose.connection.readyState === 1;
};

/* =========================================
   4. CONNECTION EVENTS
========================================= */

mongoose.connection.on('connected', () => {
  logger.info(`[DB] MongoDB connected | Host: ${mongoose.connection.host}`);
});

mongoose.connection.on('disconnected', () => {
  logger.warn('[DB] MongoDB disconnected. Driver recovery may be in progress.');
});

mongoose.connection.on('reconnected', () => {
  logger.info('[DB] MongoDB connection restored.');
});

mongoose.connection.on('error', (error) => {
  logger.error('[DB] MongoDB connection error', {
    message: error.message,
  });
});

/* =========================================
   5. RETRY DELAY
========================================= */

const sleep = (ms) => {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
};

const getRetryDelay = (attempt) => {
  const exponentialDelay = Math.min(INITIAL_RETRY_DELAY * 2 ** (attempt - 1), MAX_RETRY_DELAY);

  // Add 0–25% random jitter.
  const jitter = Math.random() * exponentialDelay * 0.25;

  return Math.round(exponentialDelay + jitter);
};

/* =========================================
   6. CONNECTION LOGIC
========================================= */

const establishConnection = async () => {
  if (!MONGO_URI) {
    throw new Error('MONGO_URI is missing.');
  }

  if (shutdownRequested) {
    throw new Error('Database shutdown already requested.');
  }

  if (isMongoConnected()) {
    return mongoose.connection;
  }

  for (let attempt = 1; attempt <= MAX_CONNECTION_ATTEMPTS; attempt++) {
    if (shutdownRequested) {
      throw new Error('Database connection cancelled.');
    }

    try {
      logger.info(`[DB] Connecting to MongoDB | Attempt ${attempt}/${MAX_CONNECTION_ATTEMPTS}`);

      await mongoose.connect(MONGO_URI, mongoOptions);

      logger.info('[DB] MongoDB initialization successful.');

      return mongoose.connection;
    } catch (error) {
      logger.error('[DB] Connection attempt failed', {
        attempt,
        message: error.message,
      });

      if (shutdownRequested) {
        throw error;
      }

      if (attempt === MAX_CONNECTION_ATTEMPTS) {
        logger.error('[DB] Maximum connection attempts exhausted.');

        throw error;
      }

      const delay = getRetryDelay(attempt);

      logger.warn(`[DB] Retrying connection in ${delay}ms`);

      await sleep(delay);
    }
  }
};

/* =========================================
   7. PUBLIC CONNECTION FUNCTION
========================================= */

const connectWithRetry = async () => {
  if (shutdownRequested) {
    throw new Error('Cannot connect after shutdown.');
  }

  if (isMongoConnected()) {
    return mongoose.connection;
  }

  // Prevent concurrent connection initialization.
  if (connectionPromise) {
    return connectionPromise;
  }

  connectionPromise = establishConnection();

  try {
    return await connectionPromise;
  } finally {
    connectionPromise = null;
  }
};

/* =========================================
   8. GRACEFUL DATABASE SHUTDOWN
========================================= */

export const closeMongoConnection = async () => {
  if (shutdownRequested) return;

  shutdownRequested = true;

  logger.info('[DB] Closing MongoDB connection...');

  try {
    if (connectionPromise) {
      await connectionPromise.catch(() => {});
    }

    await mongoose.disconnect();

    logger.info('[DB] MongoDB disconnected successfully.');
  } catch (error) {
    logger.error('[DB] Database shutdown failed', {
      message: error.message,
    });

    throw error;
  }
};

export default connectWithRetry;
