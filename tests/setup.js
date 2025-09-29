const mongoose = require('mongoose');
require('dotenv').config();

// Set test environment
process.env.NODE_ENV = 'test';

// Use test database
const MONGO_URI = process.env.MONGO_URI_TEST || 'mongodb://localhost:27017/test_db';

beforeAll(async () => {
  // Connect to test database
  await mongoose.connect(MONGO_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  });
});

beforeEach(async () => {
  // Clear all collections before each test
  const collections = mongoose.connection.collections;
  
  for (const key in collections) {
    const collection = collections[key];
    await collection.deleteMany({});
  }
});

afterAll(async () => {
  // Close database connection
  await mongoose.connection.close();
});

// Global test timeout
jest.setTimeout(30000);