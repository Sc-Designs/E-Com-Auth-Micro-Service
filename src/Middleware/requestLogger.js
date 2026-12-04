import { randomUUID } from 'node:crypto';

import logger from '../utils/logger.js';

const requestLogger = (req, res, next) => {
  const startTime = process.hrtime.bigint();

  const requestId = randomUUID();

  req.requestId = requestId;

  req.log = logger.child({
    requestId,
  });

  req.log.info('Incoming request', {
    method: req.method,
    url: req.originalUrl,
  });

  res.on('finish', () => {
    const duration = Number(process.hrtime.bigint() - startTime) / 1e6;

    const logData = {
      method: req.method,
      url: req.originalUrl,
      statusCode: res.statusCode,
      durationMs: Number(duration.toFixed(2)),
      requestId,
    };

    if (res.statusCode >= 500) {
      req.log.error('Request completed with server error', logData);
    } else if (res.statusCode >= 400) {
      req.log.warn('Request completed with client error', logData);
    } else {
      req.log.info('Request completed successfully', logData);
    }
  });

  next();
};

export default requestLogger;
