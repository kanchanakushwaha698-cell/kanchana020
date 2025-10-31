const { sequelize } = require('../src/models/mysql');
const User = require('../src/models/User');
const Blog = require('../src/models/Blog');
const Service = require('../src/models/Service');
const Product = require('../src/models/Product');
const Video = require('../src/models/Video');

async function addSampleData() {
  try {
    console.log('🌱 Starting to add sample data...');

    // Find or create a sample user (author)
    let sampleUser = await User.findOne({ where: { email: 'sample@example.com' } });
    if (!sampleUser) {
      sampleUser = await User.create({
        name: 'Sample Author',
        username: 'sampleauthor',
        email: 'sample@example.com',
        password: '$2a$10$sample.hashed.password.here',
        role: 'user',
        isActive: true
      });
      console.log('✅ Created sample user');
    } else {
      console.log('✅ Sample user already exists');
    }

    // Add sample blogs
    const sampleBlogs = [
      {
        title: 'Getting Started with Web Development',
        slug: 'getting-started-web-development',
        excerpt: 'A comprehensive guide to starting your web development journey.',
        content: `
          <h2>Introduction to Web Development</h2>
          <p>Web development is an exciting field that combines creativity with technical skills. In this article, we'll explore the fundamentals of building modern web applications.</p>
          
          <h3>Frontend Technologies</h3>
          <p>Modern frontend development relies on HTML, CSS, and JavaScript. Popular frameworks like React, Vue, and Angular help developers build complex user interfaces efficiently.</p>
          
          <h3>Backend Technologies</h3>
          <p>Backend development involves server-side programming using languages like Node.js, Python, or PHP. These technologies handle data processing, authentication, and business logic.</p>
          
          <h3>Database Management</h3>
          <p>Databases store and organize your application's data. Popular choices include MySQL, PostgreSQL, MongoDB, and SQLite.</p>
          
          <p>This guide will help you understand the basics and get started with your first web project.</p>
        `,
        authorId: sampleUser.id,
        category: 'tutorial',
        tags: JSON.stringify(['web development', 'programming', 'tutorial']),
        status: 'published',
        featured: true,
        views: 150,
        likes: 25,
        readTime: 8,
        publishedAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) // 7 days ago
      },
      {
        title: 'Modern JavaScript ES6+ Features',
        slug: 'modern-javascript-es6-features',
        excerpt: 'Explore the latest JavaScript features that make development more efficient.',
        content: `
          <h2>ES6+ Features That Changed JavaScript</h2>
          <p>JavaScript has evolved significantly with ES6 and beyond. Let's explore the most important features.</p>
          
          <h3>Arrow Functions</h3>
          <p>Arrow functions provide a more concise syntax for writing functions:</p>
          <pre><code>const add = (a, b) => a + b;</code></pre>
          
          <h3>Template Literals</h3>
          <p>Template literals make string interpolation easier:</p>
          <pre><code>const message = \`Hello, \${name}!\`;</code></pre>
          
          <h3>Destructuring</h3>
          <p>Extract values from arrays and objects more efficiently:</p>
          <pre><code>const {name, age} = user;</code></pre>
          
          <h3>Promises and Async/Await</h3>
          <p>Handle asynchronous operations with cleaner syntax.</p>
        `,
        authorId: sampleUser.id,
        category: 'technology',
        tags: JSON.stringify(['javascript', 'es6', 'programming']),
        status: 'published',
        featured: false,
        views: 89,
        likes: 12,
        readTime: 6,
        publishedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000) // 3 days ago
      },
      {
        title: 'Building Responsive Web Designs',
        slug: 'building-responsive-web-designs',
        excerpt: 'Learn how to create websites that work perfectly on all devices.',
        content: `
          <h2>Responsive Design Principles</h2>
          <p>Responsive web design ensures your website looks great on all devices, from mobile phones to desktop computers.</p>
          
          <h3>Mobile-First Approach</h3>
          <p>Start designing for mobile devices first, then enhance for larger screens.</p>
          
          <h3>Flexible Grid Systems</h3>
          <p>Use CSS Grid and Flexbox to create flexible layouts that adapt to different screen sizes.</p>
          
          <h3>Media Queries</h3>
          <p>CSS media queries allow you to apply different styles based on device characteristics.</p>
          
          <h3>Responsive Images</h3>
          <p>Optimize images for different devices and screen resolutions.</p>
        `,
        authorId: sampleUser.id,
        category: 'design',
        tags: JSON.stringify(['responsive design', 'css', 'mobile']),
        status: 'published',
        featured: true,
        views: 203,
        likes: 34,
        readTime: 7,
        publishedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000) // 1 day ago
      }
    ];

    for (const blogData of sampleBlogs) {
      const existingBlog = await Blog.findOne({ where: { slug: blogData.slug } });
      if (!existingBlog) {
        await Blog.create(blogData);
      }
    }
    console.log('✅ Added sample blogs');

    // Add sample services
    const sampleServices = [
      {
        name: 'Web Development Services',
        description: `
          Our web development services include:
          - Custom website design and development
          - E-commerce solutions
          - Content management systems
          - API development and integration
          - Performance optimization
          - Ongoing maintenance and support
        `,
        shortDescription: 'Complete web development solutions for businesses of all sizes.',
        price: 2999,
        category: 'development',
        features: JSON.stringify([
          'Responsive Design',
          'SEO Optimization',
          'Mobile-First Approach',
          'Fast Loading Times',
          'Security Features'
        ]),
        duration: '4-8 weeks',
        status: 'active',
        featured: true,
        image: '/api/placeholder/400/300'
      },
      {
        name: 'Digital Marketing Solutions',
        description: `
          Our digital marketing services include:
          - Search Engine Optimization (SEO)
          - Social Media Marketing
          - Pay-Per-Click (PPC) Advertising
          - Content Marketing
          - Email Marketing Campaigns
          - Analytics and Reporting
        `,
        shortDescription: 'Boost your online presence with our comprehensive digital marketing services.',
        price: 1499,
        category: 'marketing',
        features: JSON.stringify([
          'SEO Strategy',
          'Social Media Management',
          'Content Creation',
          'Performance Analytics',
          'Monthly Reporting'
        ]),
        duration: 'Ongoing',
        status: 'active',
        featured: true,
        image: '/api/placeholder/400/300'
      },
      {
        name: 'UI/UX Design Services',
        description: `
          Our design services include:
          - User Experience (UX) Research
          - User Interface (UI) Design
          - Wireframing and Prototyping
          - Design System Creation
          - Usability Testing
          - Design Consultation
        `,
        shortDescription: 'Create engaging user experiences with our professional design services.',
        price: 1999,
        category: 'design',
        features: JSON.stringify([
          'User Research',
          'Wireframing',
          'High-Fidelity Mockups',
          'Interactive Prototypes',
          'Design Guidelines'
        ]),
        duration: '3-6 weeks',
        status: 'active',
        featured: false,
        image: '/api/placeholder/400/300'
      }
    ];

    for (const serviceData of sampleServices) {
      const existingService = await Service.findOne({ where: { name: serviceData.name } });
      if (!existingService) {
        await Service.create(serviceData);
      }
    }
    console.log('✅ Added sample services');

    // Add sample products
    const sampleProducts = [
      {
        name: 'Premium Website Template',
        description: 'A modern, responsive website template perfect for business websites.',
        price: 49.99,
        originalPrice: 79.99,
        category: 'Templates',
        tags: JSON.stringify(['template', 'website', 'responsive', 'business']),
        features: JSON.stringify([
          'Fully Responsive Design',
          'Clean Modern Layout',
          'Easy Customization',
          'Cross-Browser Compatible',
          'SEO Optimized'
        ]),
        specifications: JSON.stringify({
          'File Format': 'HTML, CSS, JavaScript',
          'Browser Support': 'All Modern Browsers',
          'Framework': 'Bootstrap 5',
          'License': 'Commercial Use'
        }),
        inStock: true,
        featured: true,
        images: JSON.stringify([
          '/api/placeholder/600/400',
          '/api/placeholder/600/400',
          '/api/placeholder/600/400'
        ]),
        downloadUrl: '/downloads/premium-template.zip',
        views: 456,
        salesCount: 23
      },
      {
        name: 'E-commerce Dashboard UI Kit',
        description: 'Complete UI kit for building modern e-commerce admin dashboards.',
        price: 89.99,
        originalPrice: 129.99,
        category: 'UI Kits',
        tags: JSON.stringify(['ui kit', 'dashboard', 'ecommerce', 'admin']),
        features: JSON.stringify([
          '50+ Pre-built Components',
          'Multiple Chart Types',
          'Dark & Light Themes',
          'Mobile Responsive',
          'React & Vue Versions'
        ]),
        specifications: JSON.stringify({
          'Components': '50+',
          'Frameworks': 'React, Vue, HTML',
          'File Format': 'Figma, Sketch, XD',
          'License': 'Extended Commercial'
        }),
        inStock: true,
        featured: true,
        images: JSON.stringify([
          '/api/placeholder/600/400',
          '/api/placeholder/600/400',
          '/api/placeholder/600/400'
        ]),
        downloadUrl: '/downloads/dashboard-ui-kit.zip',
        views: 312,
        salesCount: 15
      },
      {
        name: 'Icon Pack Pro',
        description: 'Professional icon pack with over 1000 high-quality icons.',
        price: 29.99,
        originalPrice: 39.99,
        category: 'Icons',
        tags: JSON.stringify(['icons', 'vector', 'svg', 'design']),
        features: JSON.stringify([
          '1000+ Premium Icons',
          'Multiple Formats (SVG, PNG, ICO)',
          'Consistent Design Style',
          'Easily Customizable',
          'Commercial License'
        ]),
        specifications: JSON.stringify({
          'Icon Count': '1000+',
          'Formats': 'SVG, PNG, ICO',
          'Styles': 'Outline, Filled, Colored',
          'License': 'Commercial Use'
        }),
        inStock: true,
        featured: false,
        images: JSON.stringify([
          '/api/placeholder/600/400',
          '/api/placeholder/600/400'
        ]),
        downloadUrl: '/downloads/icon-pack-pro.zip',
        views: 189,
        salesCount: 31
      }
    ];

    for (const productData of sampleProducts) {
      const existingProduct = await Product.findOne({ where: { name: productData.name } });
      if (!existingProduct) {
        await Product.create(productData);
      }
    }
    console.log('✅ Added sample products');

    // Add sample videos
    const sampleVideos = [
      // Placeholder sample videos without external links. Admin can add real URLs via dashboard.
      {
        source: 'unknown',
        sourceId: null,
        url: '',
        title: 'Sample Video 1',
        description: 'Placeholder sample video entry. Replace via Admin Videos.',
        thumbnailUrl: '',
        permalinkUrl: '',
        publishedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
        durationSeconds: 0,
        isVisible: true,
        tags: JSON.stringify(['sample']),
        sortOrder: 1
      },
      {
        source: 'unknown',
        sourceId: null,
        url: '',
        title: 'Sample Video 2',
        description: 'Placeholder sample video entry. Replace via Admin Videos.',
        thumbnailUrl: '',
        permalinkUrl: '',
        publishedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
        durationSeconds: 0,
        isVisible: true,
        tags: JSON.stringify(['sample']),
        sortOrder: 2
      },
      {
        source: 'unknown',
        sourceId: null,
        url: '',
        title: 'Sample Video 3',
        description: 'Placeholder sample video entry. Replace via Admin Videos.',
        thumbnailUrl: '',
        permalinkUrl: '',
        publishedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
        durationSeconds: 0,
        isVisible: true,
        tags: JSON.stringify(['sample']),
        sortOrder: 3
      }
    ];

    for (const videoData of sampleVideos) {
      const existingVideo = await Video.findOne({ where: { sourceId: videoData.sourceId } });
      if (!existingVideo) {
        await Video.create(videoData);
      }
    }
    console.log('✅ Added sample videos');

    console.log('🎉 Sample data added successfully!');
    console.log('');
    console.log('📊 Summary:');
    const blogCount = await Blog.count();
    const serviceCount = await Service.count();
    const productCount = await Product.count();
    const videoCount = await Video.count();
    
    console.log(`- Blogs: ${blogCount}`);
    console.log(`- Services: ${serviceCount}`);
    console.log(`- Products: ${productCount}`);
    console.log(`- Videos: ${videoCount}`);
    
  } catch (error) {
    console.error('❌ Error adding sample data:', error);
    throw error;
  }
}

// Run the script if called directly
if (require.main === module) {
  addSampleData()
    .then(() => {
      console.log('✅ Script completed successfully');
      process.exit(0);
    })
    .catch((error) => {
      console.error('❌ Script failed:', error);
      process.exit(1);
    });
}

module.exports = { addSampleData };