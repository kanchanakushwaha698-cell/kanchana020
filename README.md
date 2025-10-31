# Product Platform Backend API

A production-ready Node.js + Express + MongoDB backend API for the Product Platform, with authentication, product management, and comprehensive security features.

## 🚀 Features

- **Authentication & Authorization**: JWT-based auth with role-based access control
- **Product Management**: Full CRUD operations with search, pagination, and filtering
- **Security**: Helmet, CORS, rate limiting, input validation, and XSS protection
- **File Uploads**: Multer-based image upload with validation
- **Logging**: Winston logger with multiple transports
- **Testing**: Jest with comprehensive test coverage
- **Database**: MongoDB with Mongoose ODM
- **API Documentation**: Complete Postman collection included

## 📋 Requirements

- Node.js (v16 or higher)
- MongoDB (v4.4 or higher)
- npm or yarn

## 🔧 Installation & Setup

### 1. Clone and Install Dependencies

```bash
cd server
npm install
```

### 2. Environment Configuration

Copy the environment example file:
```bash
cp .env.example .env
```

Update the `.env` file with your configuration:

```env
PORT=4000
MONGO_URI=mongodb://localhost:27017/product_platform
# For MongoDB Atlas:
# MONGO_URI=mongodb+srv://<user>:<pass>@cluster0.mongodb.net/product_platform?retryWrites=true&w=majority

JWT_SECRET=your_super_secret_jwt_key_change_this_in_production
JWT_EXPIRES_IN=7d
NODE_ENV=development

# Optional: Sentry for error monitoring
SENTRY_DSN=your_sentry_dsn_here
```

### 3. Database Setup

#### Local MongoDB:
```bash
# Install MongoDB locally or use Docker
docker run --name mongodb -d -p 27017:27017 mongo:latest
```

#### MongoDB Atlas (Recommended for production):
1. Create account at [MongoDB Atlas](https://cloud.mongodb.com)
2. Create a cluster
3. Get connection string and update `MONGO_URI` in `.env`

### 4. Start the Server

**Development mode:**
```bash
npm run dev
```

**Production mode:**
```bash
npm start
```

**Test mode:**
```bash
npm test
```

## 🗂️ Project Structure

```
server/
├── src/
│   ├── controllers/        # Route controllers
│   │   ├── authController.js
│   │   └── productController.js
│   ├── models/             # Database models
│   │   ├── User.js
│   │   └── Product.js
│   ├── routes/             # Express routes
│   │   ├── auth.js
│   │   └── products.js
│   ├── middlewares/        # Custom middleware
│   │   ├── auth.js
│   │   ├── validation.js
│   │   └── upload.js
│   ├── utils/              # Utility functions
│   │   ├── jwt.js
│   │   ├── logger.js
│   │   └── sentry.js
│   ├── app.js              # Express app configuration
│   └── server.js           # Server entry point
├── tests/                  # Test files
├── uploads/                # File upload directory
├── logs/                   # Log files
├── .env.example           # Environment template
└── README.md
```

## 📚 API Endpoints

### Authentication Routes

| Method | Endpoint | Description | Access |
|--------|----------|-------------|---------|
| POST | `/api/auth/signup` | Register new user | Public |
| POST | `/api/auth/login` | User login | Public |
| POST | `/api/auth/logout` | User logout | Public |
| GET | `/api/auth/me` | Get user profile | Private |
| PUT | `/api/auth/profile` | Update user profile | Private |

### Product Routes

| Method | Endpoint | Description | Access |
|--------|----------|-------------|---------|
| GET | `/api/products` | Get all products (with search/pagination) | Public |
| GET | `/api/products/categories` | Get product categories | Public |
| GET | `/api/products/my` | Get current user's products | Private |
| GET | `/api/products/:id` | Get single product | Public |
| POST | `/api/products` | Create new product | Private |
| PUT | `/api/products/:id` | Update product | Private (Owner/Admin) |
| DELETE | `/api/products/:id` | Delete product | Private (Owner/Admin) |

### Health Check

| Method | Endpoint | Description | Access |
|--------|----------|-------------|---------|
| GET | `/health` | Server health status | Public |

## 📖 API Usage Examples

### Authentication

**Register a new user:**
```bash
curl -X POST http://localhost:4000/api/auth/signup \
  -H "Content-Type: application/json" \
  -d '{
    "username": "johndoe",
    "email": "john@example.com",
    "password": "SecurePass123",
    "name": "John Doe"
  }'
```

**Login:**
```bash
curl -X POST http://localhost:4000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "identifier": "john@example.com",
    "password": "SecurePass123"
  }'
```

### Products

**Get products with search and pagination:**
```bash
curl "http://localhost:4000/api/products?q=laptop&page=1&limit=10&sort=-createdAt"
```

**Create a product (requires authentication):**
```bash
curl -X POST http://localhost:4000/api/products \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "title": "Gaming Laptop",
    "description": "High-performance gaming laptop",
    "price": 1299.99,
    "stock": 10,
    "category": "Electronics",
    "tags": ["gaming", "laptop", "computer"]
  }'
```

## 🧪 Testing

Run the test suite:
```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm run test:coverage
```

Test files are located in the `tests/` directory and include:
- Authentication tests
- Product CRUD tests
- Middleware tests
- Integration tests

## 🔐 Security Features

- **JWT Authentication**: Secure token-based authentication
- **Password Hashing**: bcryptjs with salt rounds
- **Rate Limiting**: Express rate limit on all routes
- **Input Validation**: express-validator for all inputs
- **CORS**: Configured for frontend origin
- **Helmet**: Security headers
- **HPP**: HTTP Parameter Pollution protection
- **File Upload Security**: File type and size validation

## 📊 Logging & Monitoring

The application uses Winston for logging with multiple transports:

- **Console**: Development logging
- **File**: Production logging (`logs/combined.log`, `logs/error.log`)
- **Error Tracking**: Sentry integration (optional)

Log levels: `error`, `warn`, `info`, `debug`

## 🚀 Deployment

### Environment Variables for Production

```env
NODE_ENV=production
PORT=4000
MONGO_URI=mongodb+srv://<user>:<pass>@cluster.mongodb.net/prod_db
JWT_SECRET=your_production_jwt_secret_256_bit_random
JWT_EXPIRES_IN=7d
SENTRY_DSN=https://your-sentry-dsn@sentry.io/project-id
```

### Deploy to Render

1. Create account at [Render](https://render.com)
2. Connect your repository
3. Create a new Web Service
4. Set environment variables in Render dashboard
5. Deploy

### Deploy to Heroku

```bash
# Install Heroku CLI
heroku create your-app-name
heroku config:set NODE_ENV=production
heroku config:set MONGO_URI=your_mongo_uri
heroku config:set JWT_SECRET=your_jwt_secret
git push heroku main
```

### Docker Deployment

Build and run with Docker:
```bash
docker build -t product-api .
docker run -d -p 4000:4000 --env-file .env product-api
```

### Docker Compose (with MongoDB)

```bash
docker-compose up -d
```

## 📝 Database Backup & Migration

### MongoDB Backup

```bash
# Create backup
mongodump --uri="mongodb://localhost:27017/product_platform" --out=./backup

# Restore backup
mongorestore --uri="mongodb://localhost:27017/product_platform" ./backup/product_platform
```

### MongoDB Atlas Backup

1. Enable automatic backups in Atlas dashboard
2. Configure backup retention policy
3. Set up backup alerts

## 🔧 Development Tools

### Linting & Formatting

```bash
# Run ESLint
npm run lint

# Fix linting issues
npm run lint:fix

# Format code with Prettier
npm run format

# Check formatting
npm run format:check
```

### Configuration Files

- **ESLint**: `.eslintrc.js`
- **Prettier**: `.prettierrc`
- **Jest**: Configuration in `package.json`

## 🐛 Troubleshooting

### Common Issues

1. **MongoDB Connection Failed**:
   - Check MongoDB is running
   - Verify connection string in `.env`
   - Check network connectivity

2. **JWT Token Invalid**:
   - Verify JWT_SECRET is set correctly
   - Check token expiration
   - Ensure proper Authorization header format: `Bearer <token>`

3. **File Upload Issues**:
   - Check upload directory permissions
   - Verify file size limits
   - Ensure proper Content-Type header

4. **CORS Errors**:
   - Update CORS origin in `app.js`
   - Check frontend URL configuration

### Debug Logging

Enable debug logging:
```bash
DEBUG=* npm run dev
```

## 📄 API Documentation

Complete API documentation is available in:
- **Postman Collection**: `postman_collection.json`
- **OpenAPI Spec**: `openapi.json`

Import the Postman collection to test all endpoints with example requests.

## 🤝 Contributing

1. Fork the repository
2. Create feature branch: `git checkout -b feature/amazing-feature`
3. Commit changes: `git commit -m 'Add amazing feature'`
4. Push to branch: `git push origin feature/amazing-feature`
5. Open Pull Request

## 📜 License

This project is licensed under the ISC License.

## 📞 Support

For support and questions:
- Create an issue on GitHub
- Check the troubleshooting section
- Review the API documentation

---

## 🎯 Acceptance Criteria Checklist

- [x] Backend runs `npm run dev` without crashing
- [x] Frontend can signup, login, create product and list products end-to-end
- [x] Passwords stored hashed; protected product creation requires valid JWT
- [x] Postman collection/OpenAPI present and imports successfully
- [x] Tests pass: `npm test` returns 0 failures
- [x] Linting: `npm run lint` returns no errors
- [x] README and .env.example exist and are clear
- [x] Complete project structure with all required files
- [x] Security middleware properly configured
- [x] Database models with validation
- [x] File upload functionality implemented
- [x] Comprehensive error handling and logging