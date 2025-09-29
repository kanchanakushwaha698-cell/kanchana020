const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Product title is required'],
    trim: true,
    maxlength: [100, 'Title cannot exceed 100 characters']
  },
  slug: {
    type: String,
    unique: true,
    lowercase: true,
    trim: true
  },
  description: {
    type: String,
    required: [true, 'Product description is required'],
    trim: true,
    maxlength: [2000, 'Description cannot exceed 2000 characters']
  },
  price: {
    type: Number,
    required: [true, 'Product price is required'],
    min: [0, 'Price cannot be negative'],
    validate: {
      validator: function(value) {
        return Number.isFinite(value) && value >= 0;
      },
      message: 'Price must be a valid positive number'
    }
  },
  images: [{
    type: String,
    validate: {
      validator: function(url) {
        // Basic URL validation - in production you might want more sophisticated validation
        return /^https?:\/\/.+\..+/.test(url) || url.startsWith('/uploads/');
      },
      message: 'Please provide a valid image URL'
    }
  }],
  stock: {
    type: Number,
    required: [true, 'Stock quantity is required'],
    min: [0, 'Stock cannot be negative'],
    default: 0,
    validate: {
      validator: function(value) {
        return Number.isInteger(value) && value >= 0;
      },
      message: 'Stock must be a non-negative integer'
    }
  },
  category: {
    type: String,
    trim: true,
    maxlength: [50, 'Category cannot exceed 50 characters']
  },
  tags: [{
    type: String,
    trim: true,
    maxlength: [30, 'Tag cannot exceed 30 characters']
  }],
  status: {
    type: String,
    enum: ['active', 'inactive', 'draft'],
    default: 'active'
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Creator is required']
  },
  views: {
    type: Number,
    default: 0,
    min: 0
  },
  featured: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true,
  toJSON: {
    transform: function(doc, ret) {
      delete ret.__v;
      return ret;
    }
  }
});

// Indexes for performance and search
productSchema.index({ slug: 1 });
productSchema.index({ title: 'text', description: 'text' });
productSchema.index({ category: 1 });
productSchema.index({ price: 1 });
productSchema.index({ createdBy: 1 });
productSchema.index({ status: 1 });
productSchema.index({ featured: -1, createdAt: -1 });

// Pre-save middleware to generate slug
productSchema.pre('save', function(next) {
  if (this.isModified('title') || this.isNew) {
    this.slug = this.title
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '') // Remove special characters
      .replace(/\s+/g, '-') // Replace spaces with hyphens
      .replace(/-+/g, '-') // Replace multiple hyphens with single hyphen
      .trim('-'); // Remove leading/trailing hyphens
    
    // Ensure slug is unique by appending timestamp if needed
    if (!this.slug) {
      this.slug = `product-${Date.now()}`;
    }
  }
  next();
});

// Virtual for checking if product is in stock
productSchema.virtual('inStock').get(function() {
  return this.stock > 0;
});

// Instance method to increment views
productSchema.methods.incrementViews = async function() {
  this.views += 1;
  return this.save({ validateBeforeSave: false });
};

// Static method to find products by creator
productSchema.statics.findByCreator = function(creatorId, options = {}) {
  const query = this.find({ createdBy: creatorId });
  
  if (options.status) {
    query.where('status').equals(options.status);
  }
  
  return query.populate('createdBy', 'name username email');
};

// Static method for search with pagination
productSchema.statics.searchProducts = function(searchOptions = {}) {
  const {
    q = '',
    category = '',
    minPrice = 0,
    maxPrice = Number.MAX_SAFE_INTEGER,
    status = 'active',
    page = 1,
    limit = 10,
    sort = '-createdAt'
  } = searchOptions;

  let query = this.find({ status });

  // Text search
  if (q) {
    query = query.find({
      $or: [
        { title: { $regex: q, $options: 'i' } },
        { description: { $regex: q, $options: 'i' } },
        { category: { $regex: q, $options: 'i' } },
        { tags: { $in: [new RegExp(q, 'i')] } }
      ]
    });
  }

  // Category filter
  if (category) {
    query = query.where('category').regex(new RegExp(category, 'i'));
  }

  // Price range filter
  query = query.where('price').gte(minPrice).lte(maxPrice);

  // Pagination
  const skip = (page - 1) * limit;
  query = query.skip(skip).limit(parseInt(limit));

  // Sorting
  query = query.sort(sort);

  // Populate creator info
  query = query.populate('createdBy', 'name username');

  return query;
};

module.exports = mongoose.model('Product', productSchema);