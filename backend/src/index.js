const express = require('express');
const pino = require('pino');
const pinoHttp = require('pino-http');
const { v4: uuidv4 } = require('uuid');
const apm = require('elastic-apm-node').start({
  serviceName: 'logging-backend',
  serverUrl: process.env.ELASTIC_APM_SERVER_URL || 'http://apm-server:8200',
  environment: process.env.NODE_ENV || 'development',
  captureBody: 'all',
  captureHeaders: true,
  logLevel: 'off',
  centralConfig: false
});

const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  formatters: {
    level: (label) => ({ level: label }),
    bindings: (bindings) => ({
      pid: bindings.pid,
      service: 'backend'
    })
  },
  timestamp: pino.stdTimeFunctions.isoTime
});

const app = express();
const PORT = process.env.PORT || 5000;

app.use(express.json());

app.use((req, res, next) => {
  req.correlationId = req.headers['x-correlation-id'] || uuidv4();
  res.setHeader('X-Correlation-Id', req.correlationId);
  next();
});

app.use(pinoHttp({
  logger,
  genReqId: (req) => req.correlationId,
  customLogLevel: (req, res, err) => {
    if (res.statusCode >= 400 || err) return 'error';
    if (res.statusCode >= 300) return 'warn';
    return 'info';
  },
  customSuccessMessage: (req, res) => {
    return `${req.method} ${req.url} completed - ${res.statusCode}`;
  },
  customErrorMessage: (req, res, err) => {
    return `${req.method} ${req.url} failed - ${res.statusCode}: ${err.message}`;
  },
  serializers: {
    req: (req) => ({
      method: req.method,
      url: req.url,
      correlationId: req.id,
      headers: {
        'user-agent': req.headers['user-agent'],
        'content-type': req.headers['content-type']
      }
    }),
    res: (res) => ({
      statusCode: res.statusCode
    })
  }
}));

app.use((req, res, next) => {
  const start = Date.now();
  
  res.on('finish', () => {
    const duration = Date.now() - start;
    
    const logData = {
      correlationId: req.correlationId,
      method: req.method,
      url: req.url,
      statusCode: res.statusCode,
      responseTime: `${duration}ms`,
      userAgent: req.headers['user-agent']
    };

    if (res.statusCode >= 400) {
      logger.error({ ...logData, message: 'Request failed' });
    } else {
      logger.info({ ...logData, message: 'Request completed' });
    }
  });
  next();
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.get('/api/hello', (req, res) => {
  const span = apm.startSpan('process-hello');
  
  logger.info({
    correlationId: req.correlationId,
    message: 'Processing hello request',
    endpoint: '/api/hello'
  });

  if (span) span.end();

  res.json({
    success: true,
    message: 'Hello from the logging system!',
    correlationId: req.correlationId,
    timestamp: new Date().toISOString()
  });
});

app.get('/api/error', (req, res, next) => {
  logger.error({
    correlationId: req.correlationId,
    message: 'Intentional error triggered',
    endpoint: '/api/error'
  });

  const error = new Error('Intentional error for testing purposes');
  error.correlationId = req.correlationId;
  error.statusCode = 500;
  
  next(error);
});

app.use((err, req, res, next) => {
  const statusCode = err.statusCode || 500;
  const errorResponse = {
    success: false,
    error: err.message,
    correlationId: req.correlationId || 'unknown',
    timestamp: new Date().toISOString(),
    ...(process.env.NODE_ENV !== 'production' && { stack: err.stack })
  };

  logger.error({
    correlationId: req.correlationId,
    message: err.message,
    stack: err.stack,
    statusCode,
    endpoint: req.url,
    method: req.method
  });

  apm.captureError(err);

  res.status(statusCode).json(errorResponse);
});

app.use((req, res) => {
  logger.warn({
    correlationId: req.correlationId,
    message: 'Route not found',
    method: req.method,
    url: req.url
  });

  res.status(404).json({
    success: false,
    error: 'Route not found',
    correlationId: req.correlationId
  });
});

app.listen(PORT, '0.0.0.0', () => {
  logger.info({
    message: 'Server started',
    port: PORT,
    environment: process.env.NODE_ENV || 'development'
  });
});

process.on('SIGTERM', () => {
  logger.info({ message: 'SIGTERM received, shutting down gracefully' });
  process.exit(0);
});

process.on('SIGINT', () => {
  logger.info({ message: 'SIGINT received, shutting down gracefully' });
  process.exit(0);
});
