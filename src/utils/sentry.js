// Sentry configuration for error monitoring
// This is a placeholder implementation that gracefully handles missing Sentry DSN

let Sentry = null;

// Initialize Sentry only if DSN is provided
const initSentry = () => {
  try {
    if (process.env.SENTRY_DSN) {
      // Uncomment and install @sentry/node when ready to use Sentry
      // const SentrySDK = require('@sentry/node');
      // const { nodeProfilingIntegration } = require('@sentry/profiling-node');
      
      // SentrySDK.init({
      //   dsn: process.env.SENTRY_DSN,
      //   environment: process.env.NODE_ENV || 'development',
      //   integrations: [
      //     nodeProfilingIntegration(),
      //   ],
      //   // Performance Monitoring
      //   tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,
      //   // Profiling
      //   profilesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,
      // });
      
      // Sentry = SentrySDK;
      console.log('Sentry DSN provided but Sentry SDK not installed. To enable Sentry monitoring:');
      console.log('1. Run: npm install @sentry/node @sentry/profiling-node');
      console.log('2. Uncomment the Sentry initialization code in src/utils/sentry.js');
    } else {
      console.log('Sentry DSN not provided. Error monitoring disabled.');
    }
  } catch (error) {
    console.warn('Failed to initialize Sentry:', error.message);
  }
};

// Error handling middleware for Express
const sentryErrorHandler = (err, req, res, next) => {
  if (Sentry) {
    // Add user context if available
    if (req.user) {
      Sentry.setUser({
        id: req.user.id,
        email: req.user.email,
        username: req.user.username
      });
    }
    
    // Add request context
    Sentry.setTag('method', req.method);
    Sentry.setTag('url', req.originalUrl);
    Sentry.setContext('request', {
      headers: req.headers,
      body: req.body,
      params: req.params,
      query: req.query
    });
    
    // Capture the exception
    Sentry.captureException(err);
  }
  
  // Continue to next error handler
  next(err);
};

// Manual error reporting
const captureException = (error, additionalData = {}) => {
  if (Sentry) {
    Sentry.withScope((scope) => {
      // Add additional context
      Object.keys(additionalData).forEach(key => {
        scope.setExtra(key, additionalData[key]);
      });
      
      Sentry.captureException(error);
    });
  } else {
    // Fallback logging
    console.error('Error captured (Sentry not available):', error);
    if (Object.keys(additionalData).length > 0) {
      console.error('Additional data:', additionalData);
    }
  }
};

// Manual message reporting
const captureMessage = (message, level = 'info', additionalData = {}) => {
  if (Sentry) {
    Sentry.withScope((scope) => {
      scope.setLevel(level);
      
      Object.keys(additionalData).forEach(key => {
        scope.setExtra(key, additionalData[key]);
      });
      
      Sentry.captureMessage(message);
    });
  } else {
    console.log(`Message captured (Sentry not available) [${level}]:`, message);
    if (Object.keys(additionalData).length > 0) {
      console.log('Additional data:', additionalData);
    }
  }
};

// Performance monitoring
const startTransaction = (name, op = 'http.server') => {
  if (Sentry) {
    return Sentry.startTransaction({
      name,
      op
    });
  }
  
  // Fallback implementation
  return {
    setTag: () => {},
    setData: () => {},
    setStatus: () => {},
    finish: () => {}
  };
};

// Request tracing middleware
const sentryTracingHandler = () => {
  if (Sentry) {
    // Return Sentry's request handler when available
    // return Sentry.Handlers.requestHandler();
  }
  
  // Fallback middleware
  return (req, res, next) => {
    const transaction = startTransaction(`${req.method} ${req.route?.path || req.path}`);
    req.transaction = transaction;
    
    res.on('finish', () => {
      transaction.setTag('http.status_code', res.statusCode);
      transaction.finish();
    });
    
    next();
  };
};

module.exports = {
  initSentry,
  sentryErrorHandler,
  sentryTracingHandler,
  captureException,
  captureMessage,
  startTransaction,
  Sentry: () => Sentry
};