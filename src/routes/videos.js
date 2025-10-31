const express = require('express');
const router = express.Router();
const { Op } = require('sequelize');
const { fetchFeed, syncAllVideos, getActiveConfig, enrichVideoMetadata } = require('../services/videoService');
const Video = require('../models/Video');
const SyncState = require('../models/SyncState');
const { authenticateToken, requirePermission } = require('../middlewares/auth');

// Public: Combined video feed
router.get('/feed', async (req, res) => {
  try {
    const { max = '12' } = req.query;
    const data = await fetchFeed({ maxResults: Math.min(parseInt(max, 10) || 12, 50) });
    res.set('Cache-Control', 'public, max-age=120, stale-while-revalidate=300');
    res.json({ success: true, count: data.length, data });
  } catch (e) {
    console.error('Feed error:', e.message);
    res.status(500).json({ success: false, message: 'Failed to load feed' });
  }
});

// Additional endpoints: DB-backed listing
router.get('/', async (req, res) => {
  try {
    const { page = '1', limit = '12', source = 'all', sources = '', q = '', sort = 'newest' } = req.query;
    const where = { isVisible: true };
    
    // Single source legacy param
    if (source !== 'all') where.source = source;
    
    // Multi-source param
    if (sources) {
      const arr = sources.split(',').map(s=>s.trim()).filter(Boolean);
      if (arr.length) where.source = { [Op.in]: arr };
    }
    
    if (q) {
      where[Op.or] = [
        { title: { [Op.like]: `%${q}%` } },
        { description: { [Op.like]: `%${q}%` } }
      ];
    }
    
    const sortMap = {
      newest: [['publishedAt', 'DESC']],
      oldest: [['publishedAt', 'ASC']],
      updated: [['updatedAt', 'DESC']],
      manual: [['sortOrder', 'DESC'], ['publishedAt', 'DESC']]
    };
    
    const pageNum = parseInt(page, 10);
    const limitNum = Math.min(parseInt(limit, 10), 50);
    const offset = (pageNum - 1) * limitNum;
    
    const [items, total] = await Promise.all([
      Video.findAll({
        where,
        order: sortMap[sort] || sortMap.newest,
        offset,
        limit: limitNum
      }),
      Video.count({ where })
    ]);
    
    res.json({ success: true, page: pageNum, total, items });
  } catch (e) {
    console.error('List videos error:', e.message);
    res.status(500).json({ success: false, message: 'Failed to list videos' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const item = await Video.findByPk(req.params.id);
    if (!item) return res.status(404).json({ success: false, message: 'Not found' });
    res.json({ success: true, item });
  } catch (e) {
    res.status(500).json({ success: false, message: 'Failed to get video' });
  }
});

// Admin sync endpoint
router.post('/sync', authenticateToken, requirePermission('manage_content'), async (req, res) => {
  try {
    const result = await syncAllVideos({});
    res.json({ success: true, result });
  } catch (e) {
    console.error('Sync error:', e.message);
    res.status(500).json({ success: false, message: 'Sync failed' });
  }
});

// Admin: Create video
router.post('/', authenticateToken, requirePermission('manage_content'), async (req, res) => {
  try {
    const { url, title, description, isVisible = true } = req.body;

    if (!url) {
      return res.status(400).json({ success: false, message: 'URL is required' });
    }

    const cleanUrl = String(url).trim();

    // Idempotent: if video with same URL exists, return it as success
    const existing = await Video.findOne({ where: { url: cleanUrl } });
    if (existing) {
      return res.status(200).json({ success: true, message: 'Video already exists', video: existing, duplicated: true });
    }

    // Determine source and extract sourceId from URL (Enhanced parsing)
    let source = 'unknown';
    let sourceId = null;

    try {
      const urlObj = new URL(cleanUrl);
      const hostname = urlObj.hostname.toLowerCase();

      if (hostname.includes('facebook.com') || cleanUrl.includes('facebook.com')) {
        source = 'facebook';
        const fbMatches = [
          cleanUrl.match(/facebook\.com\/.*\/posts\/([^/?]+)/),
          cleanUrl.match(/facebook\.com\/.*\/videos\/([^/?]+)/),
          cleanUrl.match(/facebook\.com\/share\/p\/([^/?]+)/),
          cleanUrl.match(/facebook\.com\/share\/r\/([^/?]+)/),
          cleanUrl.match(/facebook\.com\/share\/v\/([^/?]+)/),
          cleanUrl.match(/facebook\.com\/watch\/\?v=([^&]+)/),
          cleanUrl.match(/facebook\.com\/.*\/([0-9]+)/),
        ];
        for (const match of fbMatches) {
          if (match && match[1]) { sourceId = match[1]; break; }
        }
        if (!sourceId) {
          const pathParts = urlObj.pathname.split('/').filter(Boolean);
          sourceId = pathParts[pathParts.length - 1] || null;
        }
      } else if (hostname.includes('instagram.com') || cleanUrl.includes('instagram.com')) {
        source = 'instagram';
        const igMatches = [
          cleanUrl.match(/instagram\.com\/(?:p|reel)\/([^/?]+)/),
          cleanUrl.match(/instagram\.com\/tv\/([^/?]+)/),
          cleanUrl.match(/instagram\.com\/stories\/[^/]+\/([^/?]+)/),
        ];
        for (const match of igMatches) {
          if (match && match[1]) { sourceId = match[1]; break; }
        }
      } else if (hostname.includes('youtube.com') || hostname.includes('youtu.be') || cleanUrl.includes('youtube.com')) {
        source = 'youtube';
      }

      console.log(`URL parsing: ${cleanUrl} -> source: ${source}, sourceId: ${sourceId}`);
    } catch (e) {
      // Invalid URL, but we'll still store it
      console.warn('Invalid URL format:', cleanUrl, e.message);
    }

    // Determine next sortOrder for platform groups (only for fb/ig manual ordering convenience)
    let sortOrder = 0;
    if (['facebook','instagram'].includes(source)) {
      const maxDoc = await Video.findOne({ 
        where: { source },
        order: [['sortOrder', 'DESC']],
        attributes: ['sortOrder']
      });
      sortOrder = (maxDoc?.sortOrder || 0) + 1;
    }

    let thumb = '';
    let finalTitle = title;
    let permalinkUrl = cleanUrl;
    try {
      const enriched = await enrichVideoMetadata({ url: cleanUrl, source });
      thumb = enriched.thumbnailUrl || '';
      if (!finalTitle && enriched.title) finalTitle = enriched.title;
      permalinkUrl = enriched.permalinkUrl || cleanUrl;
    } catch {}

    const video = await Video.create({
      url: cleanUrl,
      source,
      sourceId,
      title: finalTitle || `Video from ${new URL(cleanUrl).hostname}`,
      description: description || '',
      isVisible,
      publishedAt: new Date(),
      sortOrder,
      thumbnailUrl: thumb,
      permalinkUrl
    });
    res.status(201).json({ success: true, video });
  } catch (e) {
    console.error('Create video error:', e.message);
    // Treat duplicates as success, fallback
    if (e.name === 'SequelizeUniqueConstraintError' || e.code === 11000) {
      try {
        const existing = await Video.findOne({ where: { url: req.body?.url } });
        if (existing) {
          return res.status(200).json({ success: true, message: 'Video already exists', video: existing, duplicated: true });
        }
      } catch (_) {}
    }
    res.status(500).json({ success: false, message: 'Create failed' });
  }
});

// Admin: bulk reorder (expects array of {id, sortOrder})
router.put('/reorder/bulk', authenticateToken, requirePermission('manage_content'), async (req, res) => {
  try {
    const { items } = req.body;
    if (!Array.isArray(items)) return res.status(400).json({ success:false, message:'Items array required' });
    
    let updated = 0;
    for (const item of items) {
      if (item.id && typeof item.sortOrder === 'number') {
        const [affectedRows] = await Video.update(
          { sortOrder: item.sortOrder },
          { where: { id: item.id } }
        );
        updated += affectedRows;
      }
    }
    
    res.json({ success:true, updated });
  } catch (e) {
    console.error('Reorder error:', e.message);
    res.status(500).json({ success:false, message:'Reorder failed' });
  }
});

// Admin: Update video
router.put('/:id', authenticateToken, requirePermission('manage_content'), async (req, res) => {
  try {
    const [updatedRowsCount] = await Video.update(
      { ...req.body, updatedAt: new Date() },
      { where: { id: req.params.id } }
    );
    
    if (updatedRowsCount === 0) {
      return res.status(404).json({ success: false, message: 'Video not found' });
    }
    
    const video = await Video.findByPk(req.params.id);
    res.json({ success: true, video });
  } catch (e) {
    console.error('Update video error:', e.message);
    res.status(500).json({ success: false, message: 'Update failed' });
  }
});

// Admin: Delete video
router.delete('/:id', authenticateToken, requirePermission('manage_content'), async (req, res) => {
  try {
    const deletedRowsCount = await Video.destroy({
      where: { id: req.params.id }
    });
    
    if (deletedRowsCount === 0) {
      return res.status(404).json({ success: false, message: 'Video not found' });
    }
    
    res.json({ success: true, message: 'Video deleted successfully' });
  } catch (e) {
    console.error('Delete video error:', e.message);
    res.status(500).json({ success: false, message: 'Delete failed' });
  }
});

router.get('/status/info', authenticateToken, requirePermission('manage_content'), async (req, res) => {
  try {
    const status = await SyncState.findOne({ where: { key: 'videos:lastSync' } });
    res.json({ success: true, status });
  } catch (e) {
    res.status(500).json({ success: false, message: 'Failed to get status' });
  }
});

// Admin: preview resolved config (no secrets)
router.get('/config/resolved', authenticateToken, requirePermission('manage_content'), async (req, res) => {
  try {
    const cfg = await getActiveConfig();
    const safe = {
      facebook: { enabled: cfg.facebook.enabled, pageId: cfg.facebook.pageId, accessToken: !!cfg.facebook.accessToken },
      instagram: { enabled: cfg.instagram.enabled, userId: cfg.instagram.userId, accessToken: !!cfg.instagram.accessToken },
    };
    res.json({ success: true, config: safe });
  } catch (e) {
    res.status(500).json({ success: false, message: 'Failed to resolve config' });
  }
});

module.exports = router;
