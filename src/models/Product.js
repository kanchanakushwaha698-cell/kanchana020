const { DataTypes } = require('sequelize');
const slugify = require('slugify');
const { sequelize } = require('../config/database');

const Product = sequelize.define('Product', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  name: {
    type: DataTypes.STRING(200),
    allowNull: false,
    validate: {
      notEmpty: {
        msg: 'Product name is required'
      },
      len: {
        args: [1, 200],
        msg: 'Product name cannot exceed 200 characters'
      }
    }
  },
  slug: {
    type: DataTypes.STRING(255),
    unique: true,
    allowNull: false
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: false,
    validate: {
      notEmpty: {
        msg: 'Product description is required'
      }
    }
  },
  shortDescription: {
    type: DataTypes.STRING(300),
    allowNull: true
  },
  price: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false,
    defaultValue: 0.00,
    validate: {
      isDecimal: {
        msg: 'Price must be a valid decimal number'
      },
      min: {
        args: [0],
        msg: 'Price must be a positive number'
      }
    }
  },
  originalPrice: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: true,
    validate: {
      isDecimal: {
        msg: 'Original price must be a valid decimal number'
      },
      min: {
        args: [0],
        msg: 'Original price must be a positive number'
      }
    }
  },
  discountPercentage: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    validate: {
      min: {
        args: [0],
        msg: 'Discount percentage must be at least 0'
      },
      max: {
        args: [100],
        msg: 'Discount percentage cannot exceed 100'
      }
    }
  },
  sku: {
    type: DataTypes.STRING(100),
    unique: true,
    allowNull: true
  },
  category: {
    type: DataTypes.ENUM('electronics', 'clothing', 'books', 'home', 'sports', 'beauty', 'toys', 'automotive', 'food', 'other'),
    defaultValue: 'other',
    allowNull: false
  },
  subcategory: {
    type: DataTypes.STRING(100),
    allowNull: true
  },
  brand: {
    type: DataTypes.STRING(100),
    allowNull: true
  },
  tags: {
    type: DataTypes.JSON,
    defaultValue: []
  },
  images: {
    type: DataTypes.JSON,
    defaultValue: [],
    validate: {
      isValidImages(value) {
        if (!Array.isArray(value)) {
          throw new Error('Images must be an array');
        }
        // Check if each image has required properties
        for (const img of value) {
          if (!img.url) {
            throw new Error('Each image must have a URL');
          }
        }
      }
    }
  },
  featuredImage: {
    type: DataTypes.STRING(500),
    allowNull: true,
    validate: {
      isUrl: {
        msg: 'Featured image must be a valid URL'
      }
    }
  },
  specifications: {
    type: DataTypes.JSON,
    defaultValue: {}
  },
  features: {
    type: DataTypes.JSON,
    defaultValue: []
  },
  status: {
    type: DataTypes.ENUM('active', 'inactive', 'discontinued', 'out_of_stock'),
    defaultValue: 'active'
  },
  stock: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    validate: {
      min: {
        args: [0],
        msg: 'Stock cannot be negative'
      }
    }
  },
  minimumStock: {
    type: DataTypes.INTEGER,
    defaultValue: 5,
    validate: {
      min: {
        args: [0],
        msg: 'Minimum stock cannot be negative'
      }
    }
  },
  weight: {
    type: DataTypes.DECIMAL(8, 2),
    allowNull: true,
    validate: {
      min: {
        args: [0],
        msg: 'Weight must be positive'
      }
    }
  },
  dimensions: {
    type: DataTypes.JSON,
    defaultValue: {},
    comment: 'Store length, width, height'
  },
  shippingClass: {
    type: DataTypes.ENUM('standard', 'express', 'overnight', 'digital'),
    defaultValue: 'standard'
  },
  featured: {
    type: DataTypes.BOOLEAN,
    defaultValue: false
  },
  onSale: {
    type: DataTypes.BOOLEAN,
    defaultValue: false
  },
  saleStartDate: {
    type: DataTypes.DATE,
    allowNull: true
  },
  saleEndDate: {
    type: DataTypes.DATE,
    allowNull: true
  },
  rating: {
    type: DataTypes.DECIMAL(3, 2),
    defaultValue: 0.00,
    validate: {
      min: {
        args: [0],
        msg: 'Rating must be at least 0'
      },
      max: {
        args: [5],
        msg: 'Rating cannot exceed 5'
      }
    }
  },
  reviewCount: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    validate: {
      min: {
        args: [0],
        msg: 'Review count cannot be negative'
      }
    }
  },
  totalSales: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    validate: {
      min: {
        args: [0],
        msg: 'Total sales cannot be negative'
      }
    }
  },
  seoMetaTitle: {
    type: DataTypes.STRING(60),
    allowNull: true
  },
  seoMetaDescription: {
    type: DataTypes.STRING(160),
    allowNull: true
  },
  seoKeywords: {
    type: DataTypes.JSON,
    defaultValue: []
  },
  isDigital: {
    type: DataTypes.BOOLEAN,
    defaultValue: false
  },
  downloadUrl: {
    type: DataTypes.STRING(500),
    allowNull: true,
    validate: {
      isUrl: {
        msg: 'Download URL must be valid'
      }
    }
  },
  downloadLimit: {
    type: DataTypes.INTEGER,
    allowNull: true,
    validate: {
      min: {
        args: [1],
        msg: 'Download limit must be at least 1'
      }
    }
  },
  addedById: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'users',
      key: 'id'
    }
  }
}, {
  tableName: 'products',
  timestamps: true,
  indexes: [
    {
      fields: ['name']
    },
    {
      fields: ['description']
    },
    {
      fields: ['category']
    },
    {
      fields: ['brand']
    },
    {
      fields: ['price']
    },
    {
      fields: ['status']
    },
    {
      fields: ['featured']
    },
    {
      fields: ['onSale']
    },
    {
      fields: ['rating']
    },
    {
      fields: ['totalSales']
    },
    {
      fields: ['addedById']
    },
    {
      unique: true,
      fields: ['slug']
    },
    {
      unique: true,
      fields: ['sku']
    }
  ],
  hooks: {
    beforeCreate: (product) => {
      if (product.name) {
        product.slug = slugify(product.name, { 
          lower: true, 
          strict: true,
          remove: /[*+~.()'"!:@]/g
        });
      }
      
      // Auto-generate SKU if not provided
      if (!product.sku) {
        const timestamp = Date.now().toString().slice(-6);
        const namePrefix = product.name ? product.name.substring(0, 3).toUpperCase() : 'PRD';
        product.sku = `${namePrefix}${timestamp}`;
      }
      
      // Calculate discount percentage if original price is provided
      if (product.originalPrice && product.price) {
        product.discountPercentage = Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100);
        product.onSale = product.discountPercentage > 0;
      }
    },
    beforeUpdate: (product) => {
      if (product.changed('name')) {
        product.slug = slugify(product.name, { 
          lower: true, 
          strict: true,
          remove: /[*+~.()'"!:@]/g
        });
      }
      
      // Recalculate discount percentage
      if (product.changed('originalPrice') || product.changed('price')) {
        if (product.originalPrice && product.price) {
          product.discountPercentage = Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100);
          product.onSale = product.discountPercentage > 0;
        }
      }
      
      // Update stock status
      if (product.changed('stock')) {
        if (product.stock === 0) {
          product.status = 'out_of_stock';
        } else if (product.status === 'out_of_stock') {
          product.status = 'active';
        }
      }
    }
  }
});

// Virtual for final price with discount
Product.prototype.getFinalPrice = function() {
  return this.onSale && this.originalPrice ? this.price : this.originalPrice || this.price;
};

// Virtual for stock status
Product.prototype.getStockStatus = function() {
  if (this.stock === 0) return 'out_of_stock';
  if (this.stock <= this.minimumStock) return 'low_stock';
  return 'in_stock';
};

// Virtual for sale status
Product.prototype.isOnSale = function() {
  if (!this.onSale) return false;
  
  const now = new Date();
  if (this.saleStartDate && now < this.saleStartDate) return false;
  if (this.saleEndDate && now > this.saleEndDate) return false;
  
  return true;
};

// Static method to get active products
Product.getActive = function(options = {}) {
  const {
    category,
    brand,
    featured,
    onSale,
    minPrice,
    maxPrice,
    limit = 12,
    offset = 0,
    sortBy = 'createdAt',
    sortOrder = 'DESC'
  } = options;

  let where = { status: 'active' };

  if (category && category !== 'all') {
    where.category = category;
  }

  if (brand) {
    where.brand = brand;
  }

  if (featured === true) {
    where.featured = true;
  }

  if (onSale === true) {
    where.onSale = true;
  }

  if (minPrice !== undefined || maxPrice !== undefined) {
    const { Op } = require('sequelize');
    where.price = {};
    if (minPrice !== undefined) where.price[Op.gte] = minPrice;
    if (maxPrice !== undefined) where.price[Op.lte] = maxPrice;
  }

  return this.findAll({
    where,
    include: [{
      model: require('./User'),
      as: 'addedBy',
      attributes: ['id', 'name', 'email']
    }],
    order: [[sortBy, sortOrder]],
    offset,
    limit
  });
};

// Static method for search
Product.search = function(searchQuery, options = {}) {
  const { Op } = require('sequelize');
  const {
    category,
    brand,
    minPrice,
    maxPrice,
    limit = 12,
    offset = 0,
    sortBy = 'createdAt',
    sortOrder = 'DESC'
  } = options;

  let where = { 
    status: 'active',
    [Op.or]: [
      { name: { [Op.like]: `%${searchQuery}%` } },
      { description: { [Op.like]: `%${searchQuery}%` } },
      { shortDescription: { [Op.like]: `%${searchQuery}%` } },
      { brand: { [Op.like]: `%${searchQuery}%` } }
    ]
  };

  if (category && category !== 'all') {
    where.category = category;
  }

  if (brand) {
    where.brand = brand;
  }

  if (minPrice !== undefined || maxPrice !== undefined) {
    where.price = {};
    if (minPrice !== undefined) where.price[Op.gte] = minPrice;
    if (maxPrice !== undefined) where.price[Op.lte] = maxPrice;
  }

  return this.findAll({
    where,
    include: [{
      model: require('./User'),
      as: 'addedBy',
      attributes: ['id', 'name', 'email']
    }],
    order: [[sortBy, sortOrder]],
    offset,
    limit
  });
};

// Instance method to update stock
Product.prototype.updateStock = function(quantity, operation = 'subtract') {
  if (operation === 'subtract') {
    this.stock = Math.max(0, this.stock - quantity);
  } else if (operation === 'add') {
    this.stock += quantity;
  }
  
  if (this.stock === 0) {
    this.status = 'out_of_stock';
  } else if (this.status === 'out_of_stock') {
    this.status = 'active';
  }
  
  return this.save();
};

// Instance method to add review
Product.prototype.addReview = function(rating) {
  const totalRating = (this.rating * this.reviewCount) + rating;
  this.reviewCount += 1;
  this.rating = (totalRating / this.reviewCount).toFixed(2);
  return this.save({ validate: false });
};

// Instance method to increment sales
Product.prototype.incrementSales = function(quantity = 1) {
  this.totalSales += quantity;
  return this.save({ validate: false });
};

// Static method to get related products
Product.getRelated = function(productId, category, limit = 4) {
  const { Op } = require('sequelize');
  
  return this.findAll({
    where: {
      id: { [Op.ne]: productId },
      category: category,
      status: 'active'
    },
    include: [{
      model: require('./User'),
      as: 'addedBy',
      attributes: ['id', 'name', 'email']
    }],
    order: [['totalSales', 'DESC']],
    limit
  });
};

// Static method to get low stock products
Product.getLowStock = function() {
  const { Op } = require('sequelize');
  
  return this.findAll({
    where: {
      status: 'active',
      stock: {
        [Op.lte]: sequelize.col('minimumStock')
      }
    },
    order: [['stock', 'ASC']]
  });
};

module.exports = Product;