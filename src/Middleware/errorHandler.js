import logger from '../utils/logger.js';

const errorHandler = (err, req, res, next) => {
  const statusCode = err.statusCode || 500;

  (req.log || logger).error('Request failed', {
    requestId: req.requestId,
    method: req.method,
    url: req.originalUrl,
    statusCode,
    errorName: err.name,
    errorMessage: err.message,
    stack: err.stack,
  });

  if (res.headersSent) {
    return next(err);
  }

  res.status(statusCode).json({
    success: false,
    message: statusCode >= 500 ? 'Internal Server Error' : err.message,
    requestId: req.requestId,
  });
};

export default errorHandler;
