const { validationResult } = require('express-validator');
const { Op } = require('sequelize');
const Blog = require('../models/Blog');

/**
 * Get all published blog posts with filtering and search
 * GET /api/blogs
 */
const getBlogs = async (req, res) => {
  try {
    const {
      category = 'all',
      search,
      featured,
      page = 1,
      limit = 10,
      sortBy = 'publishedAt',
      sortOrder = 'desc'
    } = req.query;

    const offset = (parseInt(page) - 1) * parseInt(limit);
    const sortOrderValue = sortOrder.toUpperCase() === 'DESC' ? 'DESC' : 'ASC';

    let blogs;
    let total;

    if (search) {
      // Use search method for text search
      blogs = await Blog.search(search, {
        category: category !== 'all' ? category : undefined,
        featured: featured === 'true' ? true : undefined,
        sortBy,
        sortOrder: sortOrderValue,
        limit: parseInt(limit),
        offset
      });

      // Get total count for search
      total = await Blog.count({
        where: { 
          status: 'published',
          [Op.or]: [
            { title: { [Op.like]: `%${search}%` } },
            { content: { [Op.like]: `%${search}%` } },
            { excerpt: { [Op.like]: `%${search}%` } }
          ],
          ...(category !== 'all' && { category }),
          ...(featured === 'true' && { featured: true })
        }
      });
    } else {
      // Regular filtering
      blogs = await Blog.getPublished({
        category: category !== 'all' ? category : undefined,
        featured: featured === 'true' ? true : undefined,
        sortBy,
        sortOrder: sortOrderValue,
        limit: parseInt(limit),
        offset
      });

      // Get total count
      const countWhere = { 
        status: 'published',
        ...(category !== 'all' && { category }),
        ...(featured === 'true' && { featured: true })
      };
      
      total = await Blog.count({ where: countWhere });
    }

    res.status(200).json({
      success: true,
      data: blogs,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(total / parseInt(limit)),
        totalItems: total,
        hasNext: parseInt(page) * parseInt(limit) < total,
        hasPrev: parseInt(page) > 1
      },
      filters: {
        category,
        search,
        featured
      }
    });

  } catch (error) {
    console.error('Get blogs error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch blog posts'
    });
  }
};

/**
 * Get single blog post by ID or slug
 * GET /api/blogs/:id
 */
const getBlog = async (req, res) => {
  try {
    const { id } = req.params;
    let blog;

    // Check if id is numeric (database ID) or treat as slug
    if (!isNaN(id)) {
      blog = await Blog.findOne({ 
        where: {
          id: id, 
          status: 'published' 
        },
        include: [{
          model: require('../models/User'),
          as: 'author',
          attributes: ['name', 'email']
        }]
      });
    } else {
      blog = await Blog.findOne({ 
        where: {
          slug: id, 
          status: 'published' 
        },
        include: [{
          model: require('../models/User'),
          as: 'author',
          attributes: ['name', 'email']
        }]
      });
    }

    if (!blog) {
      return res.status(404).json({
        success: false,
        message: 'Blog post not found'
      });
    }

    // Increment views
    await blog.increment('views');

    // Get related posts
    const relatedPosts = await Blog.getRelated(blog.id, blog.category, 3);

    res.status(200).json({
      success: true,
      data: {
        ...blog.toJSON(),
        relatedPosts
      }
    });

  } catch (error) {
    console.error('Get blog error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch blog post'
    });
  }
};

/**
 * Get blog categories
 * GET /api/blogs/categories
 */
const getCategories = async (req, res) => {
  try {
    const categories = await Blog.findAll({
      attributes: [[require('sequelize').fn('DISTINCT', require('sequelize').col('category')), 'category']],
      where: { status: 'published' },
      raw: true
    });
    
    // Get blog count for each category
    const categoriesWithCount = await Promise.all(
      categories.map(async (categoryObj) => {
        const category = categoryObj.category;
        const count = await Blog.count({ where: { category, status: 'published' } });
        return { name: category, count };
      })
    );

    res.status(200).json({
      success: true,
      data: categoriesWithCount
    });

  } catch (error) {
    console.error('Get categories error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch categories'
    });
  }
};

/**
 * Get featured blog posts
 * GET /api/blogs/featured
 */
const getFeaturedBlogs = async (req, res) => {
  try {
    const { limit = 5 } = req.query;

    const blogs = await Blog.getPublished({
      featured: true,
      limit: parseInt(limit),
      sortBy: 'publishedAt',
      sortOrder: 'DESC'
    });

    res.status(200).json({
      success: true,
      data: blogs
    });

  } catch (error) {
    console.error('Get featured blogs error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch featured blog posts'
    });
  }
};

/**
 * Create new blog post (Admin/Author only)
 * POST /api/blogs
 */
const createBlog = async (req, res) => {
  try {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        details: errors.array()
      });
    }

    const blogData = {
      ...req.body,
      authorId: req.user.id
    };

    const blog = await Blog.create(blogData);

    const populatedBlog = await Blog.findByPk(blog.id, {
      include: [{
        model: require('../models/User'),
        as: 'author',
        attributes: ['name', 'email']
      }]
    });

    res.status(201).json({
      success: true,
      message: 'Blog post created successfully',
      data: populatedBlog
    });

  } catch (error) {
    console.error('Create blog error:', error);
    
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'Blog post with this title already exists'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to create blog post'
    });
  }
};

/**
 * Update blog post (Admin/Author only)
 * PUT /api/blogs/:id
 */
const updateBlog = async (req, res) => {
  try {
    const { id } = req.params;

    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        details: errors.array()
      });
    }

    const blog = await Blog.findByPk(id);

    if (!blog) {
      return res.status(404).json({
        success: false,
        message: 'Blog post not found'
      });
    }

    // Check ownership or admin role
    if (req.user.role !== 'admin' && blog.authorId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this blog post'
      });
    }

    await Blog.update(
      { ...req.body },
      { where: { id } }
    );

    const updatedBlog = await Blog.findByPk(id, {
      include: [{
        model: require('../models/User'),
        as: 'author',
        attributes: ['name', 'email']
      }]
    });

    res.status(200).json({
      success: true,
      message: 'Blog post updated successfully',
      data: updatedBlog
    });

  } catch (error) {
    console.error('Update blog error:', error);
    
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'Blog post title must be unique'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to update blog post'
    });
  }
};

/**
 * Delete blog post (Admin/Author only)
 * DELETE /api/blogs/:id
 */
const deleteBlog = async (req, res) => {
  try {
    const { id } = req.params;

    const blog = await Blog.findByPk(id);

    if (!blog) {
      return res.status(404).json({
        success: false,
        message: 'Blog post not found'
      });
    }

    // Check ownership or admin role
    if (req.user.role !== 'admin' && blog.authorId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this blog post'
      });
    }

    await Blog.destroy({ where: { id } });

    res.status(200).json({
      success: true,
      message: 'Blog post deleted successfully'
    });

  } catch (error) {
    console.error('Delete blog error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete blog post'
    });
  }
};

/**
 * Get my blog posts (Author)
 * GET /api/blogs/my
 */
const getMyBlogs = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      status = 'all',
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const sortOrderValue = sortOrder === 'desc' ? -1 : 1;

    const query = { author: req.user.id };
    if (status !== 'all') {
      query.status = status;
    }

    const blogs = await Blog.find(query)
      .sort({ [sortBy]: sortOrderValue })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Blog.countDocuments(query);

    res.status(200).json({
      success: true,
      data: blogs,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(total / parseInt(limit)),
        totalItems: total,
        hasNext: parseInt(page) * parseInt(limit) < total,
        hasPrev: parseInt(page) > 1
      }
    });

  } catch (error) {
    console.error('Get my blogs error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch your blog posts'
    });
  }
};

/**
 * Like a blog post
 * POST /api/blogs/:id/like
 */
const likeBlog = async (req, res) => {
  try {
    const { id } = req.params;

    const blog = await Blog.findById(id);

    if (!blog) {
      return res.status(404).json({
        success: false,
        message: 'Blog post not found'
      });
    }

    await blog.incrementLikes();

    res.status(200).json({
      success: true,
      message: 'Blog post liked successfully',
      data: { likes: blog.likes }
    });

  } catch (error) {
    console.error('Like blog error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to like blog post'
    });
  }
};

/**
 * Get blog statistics (Admin only)
 * GET /api/blogs/stats
 */
const getBlogStats = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Admin access required'
      });
    }

    const totalBlogs = await Blog.count();
    const publishedBlogs = await Blog.count({ where: { status: 'published' } });
    const draftBlogs = await Blog.count({ where: { status: 'draft' } });
    const featuredBlogs = await Blog.count({ where: { featured: true } });

    const totalViews = await Blog.aggregate([
      { $group: { _id: null, total: { $sum: '$views' } } }
    ]);

    const totalLikes = await Blog.aggregate([
      { $group: { _id: null, total: { $sum: '$likes' } } }
    ]);

    const categoryStats = await Blog.aggregate([
      { $match: { status: 'published' } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    res.status(200).json({
      success: true,
      data: {
        total: totalBlogs,
        published: publishedBlogs,
        draft: draftBlogs,
        featured: featuredBlogs,
        totalViews: totalViews[0]?.total || 0,
        totalLikes: totalLikes[0]?.total || 0,
        categoryStats
      }
    });

  } catch (error) {
    console.error('Get blog stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch blog statistics'
    });
  }
};

module.exports = {
  getBlogs,
  getBlog,
  getCategories,
  getFeaturedBlogs,
  createBlog,
  updateBlog,
  deleteBlog,
  getMyBlogs,
  likeBlog,
  getBlogStats
};