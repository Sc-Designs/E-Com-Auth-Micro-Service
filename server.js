import http from 'node:http';

import app from './src/app.js';
import connectWithRetry, { closeMongoConnection } from './src/config/mongoos.js';

import logger from './src/utils/logger.js';
import { env } from './src/config/keys.js';
import redisClient from './src/config/redis.js';

const PORT = Number(env.PORT) || 5000;

const server = http.createServer(app);

server.requestTimeout = 35_000;
server.headersTimeout = 30_000;
server.keepAliveTimeout = 5_000;

let shuttingDown = false;

const SHUTDOWN_TIMEOUT = 15_000;
const HTTP_DRAIN_TIMEOUT = 5_000;
const REDIS_QUIT_TIMEOUT = 3_000;

// ==========================================
// START SERVER
// ==========================================

async function startServer() {
  try {
    logger.info('[SERVER] Initializing Auth Service...');

    await connectWithRetry();

    if (shuttingDown) return;

    await new Promise((resolve, reject) => {
      const onError = (error) => {
        server.removeListener('listening', onListening);
        reject(error);
      };

      const onListening = () => {
        server.removeListener('error', onError);
        resolve();
      };

      server.once('error', onError);
      server.once('listening', onListening);

      server.listen(PORT);
    });

    logger.info(`[SERVER] Auth Service running on port ${PORT}`);
  } catch (error) {
    logger.error('[SERVER] Startup failed', {
      message: error.message,
    });

    await shutdown('STARTUP_FAILURE', 1);
  }
}

// ==========================================
// CLOSE HTTP SERVER
// ==========================================


async function closeHttpServer() {
  if (!server.listening) {
    logger.info('[SHUTDOWN] HTTP server is not listening.');
    return;
  }

  let timeout;

  const closePromise = new Promise((resolve, reject) => {
    server.close((error) => {
      logger.info('[DEBUG] HTTP close callback triggered');

      if (error) reject(error);
      else resolve();
    });

    logger.info('[DEBUG] server.close() called');

    server.closeIdleConnections?.();

    logger.info('[DEBUG] Idle connections closed');
  });

  try {
    await Promise.race([
      closePromise,
      new Promise((_, reject) => {
        timeout = setTimeout(() => {
          logger.info('[DEBUG] HTTP drain timeout triggered');

          reject(new Error('HTTP connection drain timed out.'));
        }, HTTP_DRAIN_TIMEOUT);
      }),
    ]);

    logger.info('[SHUTDOWN] HTTP server closed.');
  } catch (error) {
    logger.warn('[SHUTDOWN] Forcing remaining HTTP connections closed.', {
      message: error.message,
    });

    server.closeAllConnections?.();

    // Wait for actual server closure.
    await closePromise;

    logger.info('[SHUTDOWN] HTTP server closed after force cleanup.');
  } finally {
    clearTimeout(timeout);
  }
}


// ==========================================
// CLOSE REDIS
// ==========================================



async function closeRedisConnection() {
  logger.info('[SHUTDOWN] Redis status before shutdown:', {
    status: redisClient.status,
  });

  if (redisClient.status === 'end') {
    logger.info('[SHUTDOWN] Redis is already disconnected.');
    return;
  }

  if (redisClient.status !== 'ready') {
    redisClient.disconnect();

    logger.info('[SHUTDOWN] Redis connection stopped.', {
      status: redisClient.status,
    });

    return;
  }

  let timeout;

  // Register before quit() to avoid missing the close event.
  const closeEvent = new Promise((resolve) => {
    redisClient.once('close', resolve);
  });

  try {
    await Promise.race([
      Promise.all([redisClient.quit(), closeEvent]),

      new Promise((_, reject) => {
        timeout = setTimeout(() => {
          reject(new Error('Redis shutdown timed out.'));
        }, REDIS_QUIT_TIMEOUT);
      }),
    ]);

    logger.info('[SHUTDOWN] Redis disconnected gracefully.');
  } catch (error) {
    redisClient.disconnect();
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}


// ==========================================
// GRACEFUL SHUTDOWN
// ==========================================

async function shutdown(signal, initialExitCode = 0) {
  if (shuttingDown) return;

  shuttingDown = true;

  let exitCode = initialExitCode;

  logger.warn(`[SERVER] ${signal} received. Starting graceful shutdown...`);

  const forceShutdown = setTimeout(() => {
    logger.error('[SHUTDOWN] Maximum shutdown time exceeded.');

    server.closeAllConnections?.();
    redisClient.disconnect();

    process.exit(1);
  }, SHUTDOWN_TIMEOUT);

  // Step 1: HTTP
  try {
    logger.info('[SHUTDOWN] Closing HTTP server...');

    await closeHttpServer();
  } catch (error) {
    exitCode = 1;

    logger.error('[SHUTDOWN] HTTP shutdown failed.', {
      message: error.message,
    });
  }

  // Step 2: Redis
  try {
    logger.info('[SHUTDOWN] Closing Redis...');

    await closeRedisConnection();
  } catch (error) {
    exitCode = 1;

    logger.error('[SHUTDOWN] Redis shutdown failed.', {
      message: error.message,
    });
  }

  // Step 3: MongoDB
  try {
    logger.info('[SHUTDOWN] Closing MongoDB...');

    await closeMongoConnection();

    logger.info('[SHUTDOWN] MongoDB disconnected.');
  } catch (error) {
    exitCode = 1;

    logger.error('[SHUTDOWN] MongoDB shutdown failed.', {
      message: error.message,
    });
  }

  // Step 4: Flush Winston
  logger.info('[SHUTDOWN] Graceful shutdown completed.');

  await new Promise((resolve) => {
    logger.once('finish', resolve);
    logger.end();
  });

  clearTimeout(forceShutdown);

  process.exitCode = exitCode;
}

// ==========================================
// PROCESS SIGNALS
// ==========================================

process.once('SIGTERM', () => {
  shutdown('SIGTERM');
});

process.once('SIGINT', () => {
  shutdown('SIGINT');
});

// ==========================================
// PROCESS ERRORS
// ==========================================

process.on('unhandledRejection', (reason) => {
  logger.error('[PROCESS] Unhandled rejection', {
    message: reason instanceof Error ? reason.message : String(reason),
  });

  shutdown('UNHANDLED_REJECTION', 1);
});

process.on('uncaughtException', (error) => {
  logger.error('[PROCESS] Uncaught exception', {
    message: error.message,
    stack: error.stack,
  });

  shutdown('UNCAUGHT_EXCEPTION', 1);
});

// ==========================================
// START APPLICATION
// ==========================================

startServer();
