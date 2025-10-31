const express = require('express');
const router = express.Router();
const { authenticateToken, requireAdmin } = require('../middlewares/auth');
const VideoSourceConfig = require('../models/VideoSourceConfig');
const { encrypt, decrypt } = require('../utils/crypto');

// GET current config (admin only)
router.get('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const cfg = await VideoSourceConfig.findOne({ key: 'default' }) || new VideoSourceConfig();
    // Do not return raw encrypted token strings; return presence flags only
    const safe = cfg.toObject();
    if (safe.facebook) {
      safe.facebook.accessTokenPresent = !!safe.facebook.accessTokenEnc;
      delete safe.facebook.accessTokenEnc;
    }
    if (safe.instagram) {
      safe.instagram.accessTokenPresent = !!safe.instagram.accessTokenEnc;
      delete safe.instagram.accessTokenEnc;
    }
    res.json(safe);
  } catch (err) {
    console.error('GET /videos/config error', err);
    res.status(500).json({ message: 'Failed to get config' });
  }
});

// PUT update config (admin only)
router.put('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const body = req.body || {};
    const cfg = await VideoSourceConfig.findOneAndUpdate(
      { key: 'default' },
      {},
      { upsert: true, new: true }
    );


    if (body.facebook) {
      cfg.facebook.enabled = !!body.facebook.enabled;
      cfg.facebook.pageId = body.facebook.pageId || '';
      if (typeof body.facebook.accessToken === 'string') {
        cfg.facebook.accessTokenEnc = body.facebook.accessToken ? encrypt(body.facebook.accessToken) : '';
      }
    }

    if (body.instagram) {
      cfg.instagram.enabled = !!body.instagram.enabled;
      cfg.instagram.userId = body.instagram.userId || '';
      if (typeof body.instagram.accessToken === 'string') {
        cfg.instagram.accessTokenEnc = body.instagram.accessToken ? encrypt(body.instagram.accessToken) : '';
      }
    }

    await cfg.save();

    const safe = cfg.toObject();
    if (safe.facebook) {
      safe.facebook.accessTokenPresent = !!safe.facebook.accessTokenEnc;
      delete safe.facebook.accessTokenEnc;
    }
    if (safe.instagram) {
      safe.instagram.accessTokenPresent = !!safe.instagram.accessTokenEnc;
      delete safe.instagram.accessTokenEnc;
    }

    res.json({ message: 'Saved', config: safe });
  } catch (err) {
    console.error('PUT /videos/config error', err);
    res.status(500).json({ message: 'Failed to save config' });
  }
});

module.exports = router;
