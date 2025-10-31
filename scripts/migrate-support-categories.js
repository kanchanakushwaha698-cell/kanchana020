// migrate-support-categories.js - Create support_categories table
require('dotenv').config();
const { sequelize } = require('../src/models');

async function migrate() {
  console.log('🔄 Starting support categories migration...');

  try {
    // Create support_categories table
    await sequelize.query(`
      CREATE TABLE IF NOT EXISTS support_categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name VARCHAR(100) NOT NULL UNIQUE,
        description TEXT,
        icon VARCHAR(50) DEFAULT 'tool',
        color VARCHAR(20) DEFAULT '#6B7280',
        is_active TINYINT(1) DEFAULT 1,
        display_order INTEGER DEFAULT 0,
        auto_assign_rules JSON,
        sla_hours INTEGER DEFAULT 48,
        metadata JSON DEFAULT '{}',
        created_at DATETIME NOT NULL,
        updated_at DATETIME NOT NULL
      )
    `);
    console.log('✅ Created support_categories table');

    // Check if categories already exist
    const [existingCategories] = await sequelize.query(
      'SELECT COUNT(*) as count FROM support_categories'
    );

    if (existingCategories[0].count === 0) {
      // Insert default categories
      const defaultCategories = [
        {
          name: 'Technical Support',
          description: 'Technical issues, bugs, and troubleshooting',
          icon: 'wrench',
          color: '#3B82F6',
          display_order: 1,
          sla_hours: 24
        },
        {
          name: 'Account & Billing',
          description: 'Account access, billing, and subscription issues',
          icon: 'credit-card',
          color: '#10B981',
          display_order: 2,
          sla_hours: 48
        },
        {
          name: 'Feature Request',
          description: 'New feature suggestions and improvements',
          icon: 'lightbulb',
          color: '#F59E0B',
          display_order: 3,
          sla_hours: 72
        },
        {
          name: 'General Inquiry',
          description: 'General questions and information requests',
          icon: 'question-circle',
          color: '#6B7280',
          display_order: 4,
          sla_hours: 48
        },
        {
          name: 'Bug Report',
          description: 'Software bugs and system errors',
          icon: 'bug',
          color: '#EF4444',
          display_order: 5,
          sla_hours: 12
        },
        {
          name: 'Content Issue',
          description: 'Issues with videos, blogs, or other content',
          icon: 'file-alt',
          color: '#8B5CF6',
          display_order: 6,
          sla_hours: 36
        }
      ];

      for (const category of defaultCategories) {
        const now = new Date().toISOString();
        await sequelize.query(`
          INSERT INTO support_categories 
          (name, description, icon, color, is_active, display_order, sla_hours, metadata, created_at, updated_at)
          VALUES 
          (?, ?, ?, ?, 1, ?, ?, '{}', ?, ?)
        `, {
          replacements: [
            category.name,
            category.description,
            category.icon,
            category.color,
            category.display_order,
            category.sla_hours,
            now,
            now
          ]
        });
        console.log(`✅ Inserted category: ${category.name}`);
      }
    } else {
      console.log('⚠️ Categories already exist, skipping insert');
    }

    console.log('✅ Migration completed successfully!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    console.error(error);
    process.exit(1);
  }
}

migrate();
