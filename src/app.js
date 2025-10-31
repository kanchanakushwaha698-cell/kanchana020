const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const hpp = require('hpp');
const cookieParser = require('cookie-parser');
const morgan = require('morgan');
const path = require('path');

// Database setup - using Sequelize (MySQL/SQLite)
const { sequelize } = require('./config/database');

// Log database type being used
console.log('✅ Database configuration loaded');

const authRoutes = require('./routes/auth');
const productRoutes = require('./routes/products');
const db = require('../db');
const { z } = require('zod');

const app = express();

// Trust proxy for rate limiting behind reverse proxies
app.set('trust proxy', 1);

// Security middleware
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" }
}));

// CORS configuration
app.use(cors({
  origin: process.env.NODE_ENV === 'production'
    ? ['https://yourdomain.com'] // Replace with actual frontend domain
    : ['http://localhost:3000', 'http://127.0.0.1:3000', 'http://localhost:4000', 'http://127.0.0.1:4000'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Authorization', 'Content-Type', 'ETag', 'if-none-match']
}));

// Rate limiting (relaxed in development to avoid blocking rapid testing)
const isProd = process.env.NODE_ENV === 'production';
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: isProd ? 100 : 10000, // Very high limit when not in production
  message: { error: 'Too many requests from this IP, please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

app.use(limiter);

// Auth route rate limiting (still relaxed in non-production)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: isProd ? 10 : 2000, // Allow many auth attempts locally
  message: { error: 'Too many authentication attempts, please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());

// Security middleware
// Note: xss-clean is deprecated, use input validation instead
app.use(hpp());

// Logging middleware
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('combined'));
}

// Static file serving for uploads
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

// Root route - Welcome page
app.get('/', (req, res) => {
  const databaseType = process.env.USE_MYSQL === 'true' ? 'MySQL' : 'MongoDB';
  const migrationStatus = process.env.USE_MYSQL === 'true' ? '✅ Migrated to MySQL' : '📋 Using MongoDB';
  
  res.send(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Product Platform API</title>
        <style>
            body { 
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; 
                margin: 0; 
                padding: 40px; 
                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                color: white;
                min-height: 100vh;
                display: flex;
                align-items: center;
                justify-content: center;
            }
            .container {
                background: rgba(255, 255, 255, 0.1);
                backdrop-filter: blur(10px);
                border-radius: 20px;
                padding: 40px;
                box-shadow: 0 8px 32px rgba(0, 0, 0, 0.1);
                border: 1px solid rgba(255, 255, 255, 0.2);
                text-align: center;
                max-width: 600px;
            }
            h1 { color: #fff; margin-bottom: 20px; font-size: 2.5em; }
            .status { 
                background: rgba(34, 197, 94, 0.2); 
                color: #22c55e; 
                padding: 10px 20px; 
                border-radius: 50px; 
                display: inline-block; 
                margin: 20px 0;
                border: 1px solid #22c55e;
            }
            .database-info {
                background: rgba(59, 130, 246, 0.2);
                color: #3b82f6;
                padding: 10px 20px;
                border-radius: 50px;
                display: inline-block;
                margin: 20px 0;
                border: 1px solid #3b82f6;
            }
            .endpoints {
                background: rgba(255, 255, 255, 0.1);
                border-radius: 15px;
                padding: 20px;
                margin: 20px 0;
                text-align: left;
            }
            .endpoint {
                margin: 10px 0;
                padding: 8px 15px;
                background: rgba(255, 255, 255, 0.1);
                border-radius: 8px;
                font-family: 'Courier New', monospace;
            }
            .method { 
                color: #fbbf24; 
                font-weight: bold; 
                margin-right: 10px;
            }
            a { color: #60a5fa; text-decoration: none; }
            a:hover { text-decoration: underline; }
            .footer {
                margin-top: 30px;
                opacity: 0.8;
                font-size: 0.9em;
            }
        </style>
    </head>
    <body>
        <div class="container">
            <h1>🚀 Product Platform API</h1>
            <div class="status">✅ Server Running</div>
            <div class="database-info">${migrationStatus} - ${databaseType}</div>
            <p>Welcome to the Product Platform Backend API Server</p>
            
            <div class="endpoints">
                <h3>📋 Available Endpoints:</h3>
                <div class="endpoint"><span class="method">GET</span> <a href="/health">/health</a> - Health Check</div>
                <div class="endpoint"><span class="method">GET</span> <a href="/api">/api</a> - API Documentation</div>
                <div class="endpoint"><span class="method">POST</span> /api/auth/signup - User Registration</div>
                <div class="endpoint"><span class="method">POST</span> /api/auth/login - User Login</div>
                <div class="endpoint"><span class="method">POST</span> /api/auth/logout - User Logout</div>
                <div class="endpoint"><span class="method">GET</span> /api/auth/me - Get User Profile</div>
                <div class="endpoint"><span class="method">GET</span> /api/products - Get Products</div>
                <div class="endpoint"><span class="method">GET</span> /api/services - Get Services</div>
                <div class="endpoint"><span class="method">GET</span> /api/blogs - Get Blogs</div>
                <div class="endpoint"><span class="method">GET</span> /api/placeholder/:width/:height - Generate Placeholder Image</div>
                ${process.env.USE_MYSQL === 'true' ? '<div class="endpoint"><span class="method">POST</span> /api/migrate/status - Migration Status</div>' : ''}
            </div>
            
            <div class="footer">
                <p>Environment: <strong>${process.env.NODE_ENV}</strong></p>
                <p>Database: <strong>${databaseType}</strong></p>
                <p>Port: <strong>${process.env.PORT || 4000}</strong></p>
                <p>Frontend: <a href="http://localhost:3000" target="_blank">http://localhost:3000</a></p>
            </div>
        </div>
    </body>
    </html>
  `);
});

// Health check endpoint - User friendly
app.get('/health', (req, res) => {
  const databaseType = process.env.USE_MYSQL === 'true' ? 'MySQL' : 'MongoDB';
  const healthData = {
    ok: true,
    database: databaseType,
    env: process.env.NODE_ENV,
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    version: process.version
  };
  
  // If request accepts HTML, return user-friendly page
  if (req.headers.accept && req.headers.accept.includes('text/html')) {
    res.send(`
      <!DOCTYPE html>
      <html lang="en">
      <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Health Check - Product Platform API</title>
          <style>
              body { 
                  font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; 
                  margin: 0; 
                  padding: 40px; 
                  background: linear-gradient(135deg, #10b981 0%, #059669 100%);
                  color: white;
                  min-height: 100vh;
                  display: flex;
                  align-items: center;
                  justify-content: center;
              }
              .container {
                  background: rgba(255, 255, 255, 0.1);
                  backdrop-filter: blur(10px);
                  border-radius: 20px;
                  padding: 40px;
                  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.1);
                  border: 1px solid rgba(255, 255, 255, 0.2);
                  text-align: center;
                  max-width: 500px;
              }
              h1 { color: #fff; margin-bottom: 20px; font-size: 2.5em; }
              .status { 
                  background: rgba(34, 197, 94, 0.3); 
                  color: #fff; 
                  padding: 15px 30px; 
                  border-radius: 50px; 
                  display: inline-block; 
                  margin: 20px 0;
                  border: 2px solid #22c55e;
                  font-size: 1.2em;
              }
              .details {
                  background: rgba(255, 255, 255, 0.1);
                  border-radius: 15px;
                  padding: 20px;
                  margin: 20px 0;
                  text-align: left;
              }
              .detail-item {
                  margin: 10px 0;
                  padding: 8px 0;
                  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
              }
              .label { 
                  color: #a7f3d0; 
                  font-weight: bold; 
                  margin-right: 10px;
              }
              a { color: #60a5fa; text-decoration: none; }
              a:hover { text-decoration: underline; }
          </style>
      </head>
      <body>
          <div class="container">
              <h1>💚 Health Check</h1>
              <div class="status">✅ Server Healthy</div>
              
              <div class="details">
                  <div class="detail-item"><span class="label">Status:</span> ${healthData.ok ? 'OK' : 'Error'}</div>
                  <div class="detail-item"><span class="label">Database:</span> ${healthData.database}</div>
                  <div class="detail-item"><span class="label">Environment:</span> ${healthData.env}</div>
                  <div class="detail-item"><span class="label">Uptime:</span> ${Math.floor(healthData.uptime)} seconds</div>
                  <div class="detail-item"><span class="label">Node Version:</span> ${healthData.version}</div>
                  <div class="detail-item"><span class="label">Timestamp:</span> ${healthData.timestamp}</div>
                  <div class="detail-item"><span class="label">Memory Usage:</span> ${Math.round(healthData.memory.heapUsed / 1024 / 1024)} MB</div>
              </div>
              
              <p><a href="/">← Back to API Home</a></p>
          </div>
      </body>
      </html>
    `);
  } else {
    // Return JSON for API calls
    res.status(200).json(healthData);
  }
});

// Migration status endpoint (only available when using MySQL)
if (process.env.USE_MYSQL === 'true') {
  app.get('/api/migrate/status', (req, res) => {
    res.json({
      migrated: true,
      database: 'MySQL',
      migrationDate: new Date().toISOString(),
      message: 'Database has been successfully migrated to MySQL'
    });
  });
}

// Health routes
app.use('/api/health', require('./routes/health'));

// API routes
app.use('/api/auth', authLimiter, authRoutes);
// Debug admin routes first
app.get('/api/admin/test', (req, res) => {
  res.json({ 
    message: 'Admin routes are working!',
    database: process.env.USE_MYSQL === 'true' ? 'MySQL' : 'MongoDB'
  });
});
// Enable admin routes with diagnostic wrapper
let adminRouterLoadError = null;
try {
  const adminRouter = require('./routes/admin');
  // Do not apply authLimiter to entire admin router; it's too restrictive for normal admin operations
  app.use('/api/admin', adminRouter);
} catch (err) {
  adminRouterLoadError = err;
  console.error('Failed to load admin routes:', err);
  app.get('/api/admin/_load_error', (req, res) => {
    res.status(500).json({ error: 'Admin routes failed to load', details: String(err && err.message || err) });
  });
}

// Settings routes for global configuration management
try {
  const settingsRoutes = require('./routes/settings');
  const videoConfigRoutes = require('./routes/videoConfig');
  app.use('/api/settings', settingsRoutes);
  app.use('/api/videos/config', videoConfigRoutes);
  console.log('✅ Settings routes loaded successfully');
} catch (err) {
  console.error('Failed to load settings routes:', err);
  app.get('/api/settings/_load_error', (req, res) => {
    res.status(500).json({ error: 'Settings routes failed to load', details: String(err && err.message || err) });
  });
}
app.use('/api/products', productRoutes);
app.use('/api/services', require('./routes/services'));
app.use('/api/blogs', require('./routes/blogs'));
app.use('/api/videos', require('./routes/videos'));
app.use('/api/youtube', require('./routes/youtube'));
app.use('/api/ads', require('./routes/ads')); // Public ads API
app.use('/api/banners', require('./routes/banners')); // Public banners API
app.use('/api/support', require('./routes/support'));
app.use('/api/support', require('./routes/userRequests')); // Intake system
app.use('/api/support', require('./routes/solvers')); // Solver management
app.use('/api/solver', require('./routes/solverSubmissions')); // Solver form submissions
app.use('/api/test', require('./routes/test'));

// Placeholder image endpoint
app.get('/api/placeholder/:width/:height', (req, res) => {
  const { width, height } = req.params;
  const { text, bg, color } = req.query;
  
  // Default values
  const displayText = text || `${width}x${height}`;
  const backgroundColor = bg ? `#${bg}` : '#e2e8f0';
  const textColor = color ? `#${color}` : '#64748b';
  
  // Create a simple SVG placeholder
  const svg = `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
    <rect width="100%" height="100%" fill="${backgroundColor}"/>
    <text x="50%" y="50%" text-anchor="middle" dy=".3em" fill="${textColor}" font-family="Arial, sans-serif" font-size="16" font-weight="bold">${displayText}</text>
  </svg>`;
  
  res.setHeader('Content-Type', 'image/svg+xml');
  res.setHeader('Cache-Control', 'public, max-age=31536000'); // Cache for 1 year
  res.send(svg);
});

// API Routes Discovery endpoint
app.get('/api', (req, res) => {
  const databaseType = process.env.USE_MYSQL === 'true' ? 'MySQL' : 'MongoDB';
  const routes = {
    message: "🚀 Product Platform API is running!",
    version: "1.0.0",
    database: databaseType,
    migrated: process.env.USE_MYSQL === 'true',
    websocket: "✅ Real-time WebSocket support enabled",
    endpoints: {
      health: "GET /health - Server health check",
      auth: {
        signup: "POST /api/auth/signup - User registration",
        login: "POST /api/auth/login - User login", 
        logout: "POST /api/auth/logout - User logout",
        me: "GET /api/auth/me - Get current user profile",
        refresh: "POST /api/auth/refresh - Refresh access token"
      },
      admin: {
        test: "GET /api/admin/test - Admin route test",
        dashboard: "GET /api/admin/* - Admin dashboard routes (requires admin role)",
        users: "GET /api/admin/users - Manage users",
        settings: "GET /api/admin/settings - Admin settings"
      },
      settings: {
        global: "GET /api/settings/global - Get global settings",
        update: "PUT /api/settings/global - Update global settings",
        section: "GET /api/settings/global/:section - Get specific section",
        reset: "POST /api/settings/global/reset - Reset to defaults",
        export: "GET /api/settings/global/export - Export settings",
        import: "POST /api/settings/global/import - Import settings"
      },
      content: {
        products: "GET /api/products - Get products list",
        services: "GET /api/services - Get services list", 
        blogs: "GET /api/blogs - Get blog posts"
      },
      utilities: {
        placeholder: "GET /api/placeholder/:width/:height - Generate placeholder image"
      }
    },
    examples: {
      getProducts: "GET /api/products?page=1&limit=10",
      getServices: "GET /api/services?category=consulting",
      getBlogs: "GET /api/blogs?category=tech",
      login: "POST /api/auth/login - Body: {identifier: 'email', password: 'pass'}",
      globalSettings: "GET /api/settings/global"
    }
  };
  
  if (process.env.USE_MYSQL === 'true') {
    routes.migration = {
      status: "GET /api/migrate/status - Check migration status"
    };
  }
  
  res.json(routes);
});

// Service Request API Routes

// Validation schema
const RequestSchema = z.object({
  service: z.string().min(1), // Allow any service string
  name: z.string().min(2),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional().or(z.literal("")),
  company: z.string().optional().or(z.literal("")),
  budget: z.string().optional().or(z.literal("")),
  timeline: z.string().optional().or(z.literal("")),
  message: z.string().optional().or(z.literal("")),
  source_page: z.string().optional().or(z.literal("")),
});

// Create request
app.post("/api/service-requests", (req, res) => {
  const parsed = RequestSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.format() });

  const { service, name, email, phone, company, budget, timeline, message, source_page } = parsed.data;
  const stmt = db.prepare(`
    INSERT INTO service_requests (service, name, email, phone, company, budget, timeline, message, source_page)
    VALUES (@service, @name, @email, @phone, @company, @budget, @timeline, @message, @source_page)
  `);
  const info = stmt.run({ service, name, email, phone, company, budget, timeline, message, source_page });
  const row = db.prepare(`SELECT * FROM service_requests WHERE id=?`).get(info.lastInsertRowid);
  res.status(201).json(row);
});

// List requests (filters: service, status, q) with pagination
app.get("/api/service-requests", (req, res) => {
  const { service, status, q } = req.query;
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 15;
  const offset = (page - 1) * limit;

  let baseSql = "FROM service_requests WHERE 1=1";
  const params = {};

  if (service) { baseSql += " AND service=@service"; params.service = service; }
  if (status)  { baseSql += " AND status=@status";   params.status = status; }
  if (q)       { 
    baseSql += " AND (name LIKE @q OR email LIKE @q OR phone LIKE @q OR message LIKE @q)";
    params.q = `%${q}%`;
  }

  const countSql = `SELECT COUNT(*) as total ${baseSql}`;
  const { total } = db.prepare(countSql).get(params);

  const dataSql = `SELECT * ${baseSql} ORDER BY datetime(created_at) DESC LIMIT @limit OFFSET @offset`;
  const rows = db.prepare(dataSql).all({ ...params, limit, offset });

  res.json({
    items: rows,
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit))
  });
});

// Update status
const StatusSchema = z.object({ status: z.enum(["new", "in_progress", "resolved", "cancelled"]) });
app.patch("/api/service-requests/:id/status", (req, res) => {
  const id = Number(req.params.id);
  const parsed = StatusSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.format() });

  const stmt = db.prepare(`UPDATE service_requests SET status=@status WHERE id=@id`);
  const info = stmt.run({ status: parsed.data.status, id });
  if (!info.changes) return res.status(404).json({ error: "Not found" });

  const row = db.prepare(`SELECT * FROM service_requests WHERE id=?`).get(id);
  res.json(row);
});

// Single
app.get("/api/service-requests/:id", (req, res) => {
  const row = db.prepare(`SELECT * FROM service_requests WHERE id=?`).get(req.params.id);
  if (!row) return res.status(404).json({ error: "Not found" });
  res.json(row);
});


// 404 handler
app.use((req, res) => {
  res.status(404).json({ 
    error: 'Route not found',
    path: req.path,
    method: req.method,
    database: process.env.USE_MYSQL === 'true' ? 'MySQL' : 'MongoDB',
    suggestion: `Try GET /api for available endpoints`,
    availableRoutes: [
      'GET /api - API documentation',
      'GET /health - Health check',
      'POST /api/auth/login - User login',
      'GET /api/products - Products list',
      'GET /api/services - Services list',
      'GET /api/blogs - Blog posts',
      'GET /api/admin/test - Admin test (requires auth)'
    ]
  });
});

// Global error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  
  // Sequelize validation error (MySQL)
  if (err.name === 'SequelizeValidationError') {
    const errors = err.errors.map(e => e.message);
    return res.status(400).json({ error: 'Validation Error', details: errors });
  }
  
  // Sequelize unique constraint error (MySQL)
  if (err.name === 'SequelizeUniqueConstraintError') {
    const field = err.errors[0]?.path || 'field';
    return res.status(400).json({ error: `${field} already exists` });
  }
  
  // Mongoose validation error (MongoDB)
  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map(e => e.message);
    return res.status(400).json({ error: 'Validation Error', details: errors });
  }
  
  // Mongoose duplicate key error (MongoDB)
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue)[0];
    return res.status(400).json({ error: `${field} already exists` });
  }
  
  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    return res.status(401).json({ error: 'Invalid token' });
  }
  
  if (err.name === 'TokenExpiredError') {
    return res.status(401).json({ error: 'Token expired' });
  }
  
  // Default error
  res.status(err.status || 500).json({
    error: process.env.NODE_ENV === 'production' ? 'Something went wrong!' : err.message,
    database: process.env.USE_MYSQL === 'true' ? 'MySQL' : 'MongoDB'
  });
});

module.exports = app;