const { DataTypes } = require('sequelize');
const slugify = require('slugify');
const { sequelize } = require('../config/database');

const Blog = sequelize.define('Blog', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  title: {
    type: DataTypes.STRING(200),
    allowNull: false,
    validate: {
      notEmpty: {
        msg: 'Blog title is required'
      },
      len: {
        args: [1, 200],
        msg: 'Title cannot exceed 200 characters'
      }
    }
  },
  slug: {
    type: DataTypes.STRING(255),
    unique: true,
    allowNull: false
  },
  excerpt: {
    type: DataTypes.STRING(300),
    allowNull: false,
    validate: {
      notEmpty: {
        msg: 'Blog excerpt is required'
      },
      len: {
        args: [1, 300],
        msg: 'Excerpt cannot exceed 300 characters'
      }
    }
  },
  content: {
    type: DataTypes.TEXT('long'),
    allowNull: false,
    validate: {
      notEmpty: {
        msg: 'Blog content is required'
      }
    }
  },
  image: {
    type: DataTypes.STRING(500),
    allowNull: true,
    validate: {
      isUrlOrPath(value) {
        if (value && value.trim().length > 0) {
          // Accept: HTTP/HTTPS URLs, Windows paths, Unix/relative paths starting with /
          const isHttpUrl = /^https?:\/\/.+/i.test(value);
          const isWindowsPath = /^[a-zA-Z]:\\.+/i.test(value);
          const isUnixPath = /^\/.+/i.test(value);
          
          if (!isHttpUrl && !isWindowsPath && !isUnixPath) {
            throw new Error('Please provide a valid image URL or file path');
          }
        }
      }
    }
  },
  authorId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'users',
      key: 'id'
    }
  },
  category: {
    type: DataTypes.ENUM('technology', 'marketing', 'business', 'tutorial', 'news', 'tips', 'other'),
    defaultValue: 'other',
    allowNull: false
  },
  tags: {
    type: DataTypes.JSON,
    defaultValue: []
  },
  status: {
    type: DataTypes.ENUM('draft', 'published', 'archived'),
    defaultValue: 'published'
  },
  featured: {
    type: DataTypes.BOOLEAN,
    defaultValue: false
  },
  views: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  likes: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  readTime: {
    type: DataTypes.INTEGER,
    defaultValue: 5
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
  publishedAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW
  }
}, {
  tableName: 'blogs',
  timestamps: true,
  indexes: [
    {
      fields: ['title']
    },
    {
      fields: ['content']
    },
    {
      fields: ['excerpt']
    },
    {
      fields: ['category']
    },
    {
      fields: ['status']
    },
    {
      fields: ['featured']
    },
    {
      fields: ['publishedAt']
    },
    {
      fields: ['views']
    },
    {
      fields: ['authorId']
    },
    {
      unique: true,
      fields: ['slug']
    }
  ],
  hooks: {
    beforeCreate: (blog) => {
      if (blog.title) {
        blog.slug = slugify(blog.title, { 
          lower: true, 
          strict: true,
          remove: /[*+~.()'"!:@]/g
        });
      }
      
      if (blog.content) {
        const wordsPerMinute = 200;
        const wordCount = blog.content.split(' ').length;
        blog.readTime = Math.ceil(wordCount / wordsPerMinute);
      }
    },
    beforeUpdate: (blog) => {
      if (blog.changed('title')) {
        blog.slug = slugify(blog.title, { 
          lower: true, 
          strict: true,
          remove: /[*+~.()'"!:@]/g
        });
      }
      
      if (blog.changed('content')) {
        const wordsPerMinute = 200;
        const wordCount = blog.content.split(' ').length;
        blog.readTime = Math.ceil(wordCount / wordsPerMinute);
      }
    }
  }
});

// Virtual for formatted date
Blog.prototype.getFormattedDate = function() {
  if (!this.publishedAt) return 'Not published';
  return this.publishedAt.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
};

// Static method to get published blogs
Blog.getPublished = function(options = {}) {
  const {
    category,
    featured,
    limit = 10,
    offset = 0,
    sortBy = 'publishedAt',
    sortOrder = 'DESC'
  } = options;

  let where = { status: 'published' };

  if (category && category !== 'all') {
    where.category = category;
  }

  if (featured === true) {
    where.featured = true;
  }

  return this.findAll({
    where,
    include: [{
      model: require('./User'),
      as: 'author',
      attributes: ['id', 'name', 'email']
    }],
    order: [[sortBy, sortOrder]],
    offset,
    limit
  });
};

// Static method for search
Blog.search = function(searchQuery, options = {}) {
  const { Op } = require('sequelize');
  const {
    category,
    featured,
    limit = 10,
    offset = 0,
    sortBy = 'publishedAt',
    sortOrder = 'DESC'
  } = options;

  let where = { 
    status: 'published',
    [Op.or]: [
      { title: { [Op.like]: `%${searchQuery}%` } },
      { content: { [Op.like]: `%${searchQuery}%` } },
      { excerpt: { [Op.like]: `%${searchQuery}%` } }
    ]
  };

  if (category && category !== 'all') {
    where.category = category;
  }

  if (featured === true) {
    where.featured = true;
  }

  return this.findAll({
    where,
    include: [{
      model: require('./User'),
      as: 'author',
      attributes: ['id', 'name', 'email']
    }],
    order: [[sortBy, sortOrder]],
    offset,
    limit
  });
};

// Instance method to increment views
Blog.prototype.incrementViews = function() {
  this.views += 1;
  return this.save({ validate: false });
};

// Instance method to increment likes
Blog.prototype.incrementLikes = function() {
  this.likes += 1;
  return this.save({ validate: false });
};

// Static method to get related posts
Blog.getRelated = function(postId, category, limit = 3) {
  const { Op } = require('sequelize');
  
  return this.findAll({
    where: {
      id: { [Op.ne]: postId },
      category: category,
      status: 'published'
    },
    include: [{
      model: require('./User'),
      as: 'author',
      attributes: ['id', 'name', 'email']
    }],
    order: [['publishedAt', 'DESC']],
    limit
  });
};

module.exports = Blog;