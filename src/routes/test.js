const express = require('express');
const router = express.Router();

/**
 * @route   GET /api/test/env
 * @desc    Test environment variables (for debugging)
 * @access  Public
 */
router.get('/env', (req, res) => {
  const apiKey = process.env.YOUTUBE_API_KEY;
  const channelId = process.env.YOUTUBE_CHANNEL_ID;
  
  res.json({
    hasApiKey: !!apiKey,
    apiKeyLength: apiKey ? apiKey.length : 0,
    apiKeyStart: apiKey ? apiKey.substring(0, 10) + '...' : null,
    hasChannelId: !!channelId,
    channelId: channelId
  });
});

module.exports = router;