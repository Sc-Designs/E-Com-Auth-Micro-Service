import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { timingSafeEqual } from 'node:crypto';
import userRouter from './routers/user.routes.js';
import requestLogger from './Middleware/requestLogger.js';
import logger from './utils/logger.js';
import { env } from './config/keys.js';

const app = express();

/* =========================================
  1. ENVIRONMENT VALIDATION
========================================= */

const gatewaySecret = env.GATEWAY_SECRET;

if (typeof gatewaySecret !== 'string' || Buffer.byteLength(gatewaySecret, 'utf8') < 32) {
  logger.error('[SECURITY] Invalid or missing GATEWAY_SECRET. Server startup aborted.');

  process.exit(1);
}

/* =========================================
   2. TRUST PROXY
========================================= */

// Render deployment: verify that one trusted proxy hop
// is correct for your deployment topology.
app.set('trust proxy', 1);

// Hide Express fingerprint.
app.disable('x-powered-by');

/* =========================================
   3. SECURITY HEADERS
========================================= */

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'none'"],
        baseUri: ["'none'"],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
        formAction: ["'none'"],
      },
    },

    hsts: {
      maxAge: 31536000,
      includeSubDomains: true,
      preload: false,
    },

    referrerPolicy: {
      policy: 'no-referrer',
    },

    frameguard: {
      action: 'deny',
    },
  })
);

/* =========================================
   4. CORS CONFIGURATION
========================================= */

const allowedOrigins = env.CORS_ORIGINS || '';

if (allowedOrigins.length === 0) {
  logger.error('[SECURITY] CORS_ORIGINS is not configured.');
  process.exit(1);
}

const corsOptions = {
  origin(origin, callback) {
    // Allow requests without Origin, such as server-to-server requests.
    if (!origin) {
      return callback(null, true);
    }

    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    logger.warn('[SECURITY] Blocked CORS origin');

    return callback(new Error('Origin not allowed by CORS'));
  },

  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],

  allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token'],

  credentials: true,

  maxAge: 86400,
};

app.use(cors(corsOptions));

/* =========================================
   5. REQUEST LOGGER
========================================= */

app.use(requestLogger);

/* =========================================
   6. HEALTH CHECK
========================================= */

// Public health endpoint for Render.
// Do not expose secrets, DB credentials or internal information.

app.get(['/', '/health'], (req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'auth-service',
  });
});

/* =========================================
   7. GATEWAY AUTHENTICATION
========================================= */

const gatewayAuth = (req, res, next) => {
  const incomingSecret = req.get('x-gateway-secret');

  if (!incomingSecret) {
    logger.warn(`[SECURITY] Missing gateway authentication | ${req.method} ${req.path}`);

    return res.status(403).json({
      message: 'Forbidden',
    });
  }

  const incomingBuffer = Buffer.from(incomingSecret, 'utf8');

  const expectedBuffer = Buffer.from(gatewaySecret, 'utf8');

  // timingSafeEqual requires equal-length buffers.
  const valid =
    incomingBuffer.length === expectedBuffer.length &&
    timingSafeEqual(incomingBuffer, expectedBuffer);

  if (!valid) {
    logger.warn(`[SECURITY] Invalid gateway authentication | ${req.method} ${req.path}`);

    return res.status(403).json({
      message: 'Forbidden',
    });
  }

  // Remove internal authentication header after verification.
  delete req.headers['x-gateway-secret'];

  next();
};

app.use(gatewayAuth);

/* =========================================
   8. REQUEST SIZE LIMITS
========================================= */

app.use(
  express.json({
    limit: '1mb',
    strict: true,
  })
);

app.use(
  express.urlencoded({
    extended: false,
    limit: '1mb',
    parameterLimit: 100,
  })
);

app.use(cookieParser());

/* =========================================
   9. GENERAL RATE LIMITER
========================================= */

const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,

  limit: 300,

  standardHeaders: true,
  legacyHeaders: false,

  message: {
    message: 'Too many requests. Please try again later.',
  },

  handler(req, res, next, options) {
    logger.warn(`[SECURITY] Rate limit exceeded | ${req.method} ${req.path}`);

    res.status(options.statusCode).json(options.message);
  },
});

app.use('/auth', generalLimiter);

/* =========================================
   10. AUTHENTICATION ROUTES
========================================= */

app.use('/auth', userRouter);

/* =========================================
   11. 404 HANDLER
========================================= */

app.use((req, res) => {
  res.status(404).json({
    message: 'Route not found',
  });
});

/* =========================================
   12. CENTRALIZED ERROR HANDLER
========================================= */

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  logger.error('[SERVER ERROR]', {
    message: err.message,
    method: req.method,
    path: req.path,
  });

  if (res.headersSent) {
    return next(err);
  }

  if (err.type === 'entity.too.large') {
    return res.status(413).json({
      message: 'Request payload too large',
    });
  }

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({
      message: 'Invalid JSON payload',
    });
  }

  if (err.message === 'Origin not allowed by CORS') {
    return res.status(403).json({
      message: 'Origin not allowed',
    });
  }

  return res.status(500).json({
    message: 'Internal server error',
  });
});

export default app;
