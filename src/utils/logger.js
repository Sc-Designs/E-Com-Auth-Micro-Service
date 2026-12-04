import winston from 'winston';
import DailyRotateFile from 'winston-daily-rotate-file';

import { env } from '../config/keys.js';

const isProduction = env.NODE_ENV === 'production';

// Common structured format
const logFormat = winston.format.combine(
  winston.format.timestamp({
    format: 'YYYY-MM-DD HH:mm:ss.SSS',
  }),
  winston.format.errors({ stack: true }),
  winston.format.splat(),
  winston.format.json()
);

// Development console format
const consoleFormat = winston.format.combine(
  winston.format.timestamp({
    format: 'YYYY-MM-DD HH:mm:ss.SSS',
  }),
  winston.format.errors({ stack: true }),
  winston.format.splat(),
  winston.format.colorize({ all: true }),
  winston.format.printf((info) => {
    const { timestamp, level, message, stack, ...metadata } = info;

    const details = Object.keys(metadata).length ? `\n${JSON.stringify(metadata, null, 2)}` : '';

    return [`[${timestamp}]`, `[${level}]`, stack || message, details].join(' ');
  })
);

// Main transports
const transports = [
  new winston.transports.Console({
    level: isProduction ? 'info' : 'debug',
    format: isProduction ? logFormat : consoleFormat,
  }),

  // All info and above
  new DailyRotateFile({
    filename: 'logs/%DATE%-combined.log',
    datePattern: 'YYYY-MM-DD',
    maxSize: '20m',
    maxFiles: '14d',
    level: 'info',
    format: logFormat,
  }),

  // Errors only
  new DailyRotateFile({
    filename: 'logs/%DATE%-error.log',
    datePattern: 'YYYY-MM-DD',
    maxSize: '20m',
    maxFiles: '30d',
    level: 'error',
    format: logFormat,
  }),
];

// Logger instance
const logger = winston.createLogger({
  level: isProduction ? 'info' : 'debug',
  format: logFormat,
  transports,

  // Capture unhandled exceptions
  exceptionHandlers: [
    new DailyRotateFile({
      filename: 'logs/exceptions.log',
      maxSize: '20m',
      maxFiles: '30d',
      format: logFormat,
    }),
  ],

  // Capture unhandled promise rejections
  rejectionHandlers: [
    new DailyRotateFile({
      filename: 'logs/rejections.log',
      maxSize: '20m',
      maxFiles: '30d',
      format: logFormat,
    }),
  ],

  exitOnError: false,
  silent: env.NODE_ENV === 'test',
});

export default logger;
