const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { validateLogin } = require('../middlewares/validation');
const { authenticateToken, authorizeRole } = require('../middlewares/auth');

// Public route for admin login
router.post('/login', validateLogin, adminController.adminLogin);

// Password reset routes (public)
router.post('/forgot-password', adminController.requestPasswordResetOTP);
router.post('/reset-password', adminController.resetPasswordWithOTP);

// Admin login page (GET request) - for testing
router.get('/login', (req, res) => {
  res.json({
    message: 'Admin Login Endpoint',
    method: 'POST',
    endpoint: '/api/admin/login',
    body: {
      identifier: 'admin@test.com',
      password: 'admin123'
    },
    example: 'Use POST request with email/username and password in body'
  });
});

// Protected admin routes (example)
router.get('/dashboard', authenticateToken, authorizeRole('admin'), adminController.getDashboard);

router.post('/change-password', authenticateToken, authorizeRole('admin'), adminController.changeAdminPassword);
router.post('/change-username', authenticateToken, authorizeRole('admin'), adminController.changeAdminUsername);

// Add other admin routes here...
router.get('/settings', authenticateToken, authorizeRole('admin'), adminController.getSiteSettings);
router.put('/settings', authenticateToken, authorizeRole('admin'), adminController.updateSiteSettings);

router.get('/posts', authenticateToken, authorizeRole('admin'), adminController.getAllPosts);
router.post('/posts', authenticateToken, authorizeRole('admin'), adminController.createPost);
router.put('/posts/:id', authenticateToken, authorizeRole('admin'), adminController.updatePost);
router.delete('/posts/:id', authenticateToken, authorizeRole('admin'), adminController.deletePost);

router.get('/services', authenticateToken, authorizeRole('admin'), adminController.getAllServices);
router.post('/services', authenticateToken, authorizeRole('admin'), adminController.createService);
router.put('/services/:id', authenticateToken, authorizeRole('admin'), adminController.updateService);
router.delete('/services/:id', authenticateToken, authorizeRole('admin'), adminController.deleteService);

router.get('/videos', authenticateToken, authorizeRole('admin'), adminController.getAllVideos);
router.post('/videos', authenticateToken, authorizeRole('admin'), adminController.createVideo);
router.put('/videos/:id', authenticateToken, authorizeRole('admin'), adminController.updateVideo);
router.delete('/videos/:id', authenticateToken, authorizeRole('admin'), adminController.deleteVideo);

router.get('/users', authenticateToken, authorizeRole('admin'), adminController.getAllUsers);
router.put('/users/:id/status', authenticateToken, authorizeRole('admin'), adminController.updateUserStatus);

router.get('/analytics', authenticateToken, authorizeRole('admin'), adminController.getAnalytics);

router.post('/files/upload', authenticateToken, authorizeRole('admin'), adminController.uploadFile);
router.get('/files', authenticateToken, authorizeRole('admin'), adminController.getFiles);
router.delete('/files/:filename', authenticateToken, authorizeRole('admin'), adminController.deleteFile);

// Image upload route (for banners, etc.)
router.post('/upload/image', authenticateToken, authorizeRole('admin'), adminController.uploadImage);

// Theme management routes
router.get('/theme', authenticateToken, authorizeRole('admin'), adminController.getThemeSettings);
router.put('/theme', authenticateToken, authorizeRole('admin'), adminController.updateThemeSettings);

// Security management routes
router.get('/security', authenticateToken, authorizeRole('admin'), adminController.getSecurityData);
router.put('/security/settings', authenticateToken, authorizeRole('admin'), adminController.updateSecuritySettings);
router.delete('/security/unblock/:ip', authenticateToken, authorizeRole('admin'), adminController.unblockIP);
router.delete('/security/sessions/:sessionId', authenticateToken, authorizeRole('admin'), adminController.terminateSession);

// System monitoring routes
router.get('/monitoring', authenticateToken, authorizeRole('admin'), adminController.getSystemMonitoring);

// Backup and restore routes
router.post('/backup', authenticateToken, authorizeRole('admin'), adminController.createBackup);
router.get('/backup', authenticateToken, authorizeRole('admin'), adminController.getBackups);
router.post('/restore/:backupId', authenticateToken, authorizeRole('admin'), adminController.restoreBackup);
router.delete('/backup/:backupId', authenticateToken, authorizeRole('admin'), adminController.deleteBackup);

// Banners management routes
router.get('/banners', authenticateToken, authorizeRole('admin'), adminController.getAllBanners);
router.post('/banners', authenticateToken, authorizeRole('admin'), adminController.createBanner);
router.put('/banners/:id', authenticateToken, authorizeRole('admin'), adminController.updateBanner);
router.delete('/banners/:id', authenticateToken, authorizeRole('admin'), adminController.deleteBanner);

// Ads management routes
router.get('/ads', authenticateToken, authorizeRole('admin'), adminController.getAllAds);
router.post('/ads', authenticateToken, authorizeRole('admin'), adminController.createAd);
router.put('/ads/:id', authenticateToken, authorizeRole('admin'), adminController.updateAd);
router.delete('/ads/:id', authenticateToken, authorizeRole('admin'), adminController.deleteAd);

// Service Requests Management Routes
router.get('/service-requests', authenticateToken, authorizeRole('admin'), adminController.getServiceRequests);
router.post('/service-requests', authenticateToken, authorizeRole('admin'), adminController.createServiceRequest);
router.get('/service-requests/:id', authenticateToken, authorizeRole('admin'), adminController.getServiceRequest);
router.patch('/service-requests/:id/status', authenticateToken, authorizeRole('admin'), adminController.updateServiceRequestStatus);
router.delete('/service-requests/:id', authenticateToken, authorizeRole('admin'), adminController.deleteServiceRequest);

// Footer Settings Management Routes
router.get('/footer-settings', authenticateToken, authorizeRole('admin'), adminController.getFooterSettings);
router.put('/footer-settings', authenticateToken, authorizeRole('admin'), adminController.updateFooterSettings);

module.exports = router;
