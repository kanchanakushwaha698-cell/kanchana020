const { Sequelize } = require('sequelize');
require('dotenv').config();

// Check if MySQL is available, otherwise use SQLite as fallback
const useSQLite = !process.env.MYSQL_HOST && !process.env.DATABASE_URL;

// Database configuration based on environment
const config = {
  development: useSQLite ? {
    dialect: 'sqlite',
    storage: './database.sqlite',
    logging: process.env.NODE_ENV === 'development' ? console.log : false,
    define: {
      underscored: false,
      timestamps: true
    }
  } : {
    username: process.env.MYSQL_USERNAME || 'root',
    password: process.env.MYSQL_PASSWORD || '',
    database: process.env.MYSQL_DATABASE || 'product_platform_dev',
    host: process.env.MYSQL_HOST || 'localhost',
    port: process.env.MYSQL_PORT || 3306,
    dialect: 'mysql',
    logging: process.env.NODE_ENV === 'development' ? console.log : false,
    pool: {
      max: 5,
      min: 0,
      acquire: 30000,
      idle: 10000
    },
    define: {
      charset: 'utf8mb4',
      collate: 'utf8mb4_unicode_ci',
      underscored: false,
      timestamps: true
    }
  },
  test: {
    dialect: 'sqlite',
    storage: ':memory:',
    logging: false,
    define: {
      underscored: false,
      timestamps: true
    }
  },
  production: {
    username: process.env.MYSQL_USERNAME,
    password: process.env.MYSQL_PASSWORD,
    database: process.env.MYSQL_DATABASE,
    host: process.env.MYSQL_HOST,
    port: process.env.MYSQL_PORT || 3306,
    dialect: 'mysql',
    logging: false,
    pool: {
      max: 20,
      min: 0,
      acquire: 30000,
      idle: 10000
    },
    dialectOptions: {
      ssl: process.env.MYSQL_SSL === 'true' ? {
        require: true,
        rejectUnauthorized: false
      } : false
    }
  }
};

const env = process.env.NODE_ENV || 'development';

// If DATABASE_URL is provided (e.g., from Render), use it directly
let sequelize;
if (process.env.DATABASE_URL) {
  console.log('🔗 Using DATABASE_URL connection string');
  sequelize = new Sequelize(process.env.DATABASE_URL, {
    dialect: 'mysql',
    logging: false,
    pool: {
      max: 20,
      min: 0,
      acquire: 30000,
      idle: 10000
    },
    dialectOptions: {
      ssl: {
        require: true,
        rejectUnauthorized: false
      }
    }
  });
} else {
  sequelize = new Sequelize(config[env]);
  
  // Log which database we're using
  if (config[env].dialect === 'sqlite') {
    console.log('📂 Using SQLite database as fallback');
  } else {
    console.log('🐬 Using MySQL database');
  }
}

module.exports = {
  sequelize,
  config
};