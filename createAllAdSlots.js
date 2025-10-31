const { Ad } = require('./src/models');

const allSlots = [
  // Videos Page
  'inline-ad-slot',
  'top-banner-slot',
  'sidebar-ad-slot',
  'footer-ad-slot',
  // Home Page
  'home-mid-banner',
  'home-bottom-banner',
  // About Page
  'about-top-banner',
  'about-inline-ad',
  'about-sidebar-ad',
  'about-footer-ad',
  // Blog Post
  'blogpost-top-banner',
  'blogpost-sidebar',
  'blogpost-inline',
  'blogpost-banner',
  // YouTube Page
  'youtube-banner-slot',
  'youtube-sidebar-slot',
  'youtube-footer-slot',
  // Support Page
  'support-top-banner',
  'support-inline-ad',
  'support-sidebar-ad',
  'support-footer-ad',
  // Services Page
  'services-top-banner',
  'services-inline-ad',
  'services-sidebar-ad',
  'services-footer-ad',
  // Contact Page
  'contact-top-banner',
  'contact-inline-ad',
  'contact-sidebar-ad',
  'contact-footer-ad',
  // Blog Page
  'blog-top-banner',
  'blog-sidebar-ad',
  'blog-bottom-banner'
];

(async () => {
  try {
    console.log('🔍 Checking existing slots...');
    const existingAds = await Ad.findAll({ attributes: ['slot'] });
    const existingSlots = existingAds.map(ad => ad.slot);
    
    const missingSlots = allSlots.filter(slot => !existingSlots.includes(slot));
    
    if (missingSlots.length === 0) {
      console.log('✅ All slots already exist!');
      process.exit(0);
    }
    
    console.log(`📝 Creating ${missingSlots.length} missing slots...`);
    
    const adsToCreate = missingSlots.map(slot => ({
      slot,
      provider: 'Google AdSense',
      code: 'ca-pub-5816723659163455/1663164554',
      clientId: 'ca-pub-5816723659163455',
      slotId: '1663164554',
      active: true,
      priority: 1
    }));
    
    await Ad.bulkCreate(adsToCreate);
    
    console.log('✅ All ad slots created successfully!');
    console.log(`📊 Created slots: ${missingSlots.join(', ')}`);
    
    const totalAds = await Ad.count();
    console.log(`📈 Total ads in database: ${totalAds}`);
    
    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
})();
