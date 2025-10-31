const express = require('express');
const fetch = require('node-fetch');
const router = express.Router();

// Simple cache (in-memory) to reduce quota usage
const cache = new Map(); // key -> { timestamp, data }
const TTL_MS = 2 * 60 * 1000; // 2 minutes

function getCache(key) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.timestamp > TTL_MS) {
    cache.delete(key);
    return null;
  }
  return entry.data;
}

function setCache(key, data) {
  cache.set(key, { timestamp: Date.now(), data });
}

// GET /api/youtube/uploads?max=50&pageToken=
router.get('/uploads', async (req, res) => {
  try {
    const apiKey = process.env.YOUTUBE_API_KEY || process.env.SERVER_YT_API_KEY;
    const channelId = process.env.YOUTUBE_CHANNEL_ID || process.env.SERVER_YT_CHANNEL_ID;
    if (!apiKey || !channelId) {
      return res.status(200).json({ success: true, items: [], nextPageToken: '', note: 'YouTube backend proxy not configured' });
    }
    const { max = '50', pageToken = '' } = req.query;
    const safeMax = Math.min(Math.max(parseInt(max, 10) || 20, 1), 50);

    const uploadsId = channelId.startsWith('UC') ? `UU${channelId.slice(2)}` : '';
    if (!uploadsId) {
      return res.status(400).json({ success: false, message: 'Invalid channel id' });
    }

    const cacheKey = `uploads:${uploadsId}:${safeMax}:${pageToken}`;
    const cached = getCache(cacheKey);
    if (cached) {
      return res.json({ success: true, cached: true, ...cached });
    }

    const params = new URLSearchParams({
      part: 'snippet,contentDetails',
      playlistId: uploadsId,
      maxResults: String(safeMax),
      key: apiKey,
    });
    if (pageToken) params.set('pageToken', pageToken);

    const playlistResp = await fetch(`https://www.googleapis.com/youtube/v3/playlistItems?${params.toString()}`);
    if (!playlistResp.ok) {
      const text = await playlistResp.text();
      return res.status(502).json({ success: false, message: 'YouTube API playlistItems failed', status: playlistResp.status, body: text });
    }
    const playlistData = await playlistResp.json();
    const rawItems = playlistData.items || [];

    const baseItems = rawItems.map(it => {
      const id = it.contentDetails?.videoId;
      const s = it.snippet || {};
      const published = s.publishedAt || '';
      return {
        id,
        platform: 'youtube',
        title: s.title || 'Untitled',
        thumbnail: id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : '',
        url: id ? `https://www.youtube.com/watch?v=${id}` : '',
        uploadDate: published ? new Date(published).toISOString() : new Date().toISOString(),
        views: 0,
        likes: null,
        description: s.description || '',
      };
    }).filter(v => v.id);

    // Stats fetch
    if (baseItems.length) {
      const ids = baseItems.map(v => v.id).join(',');
      const statsResp = await fetch(`https://www.googleapis.com/youtube/v3/videos?part=statistics&id=${ids}&key=${apiKey}`);
      if (statsResp.ok) {
        const statsData = await statsResp.json();
        const statMap = new Map((statsData.items || []).map(v => [v.id, v.statistics || {}]));
        for (const item of baseItems) {
          const st = statMap.get(item.id);
          if (st) {
            if (st.viewCount !== undefined) item.views = Number(st.viewCount);
            if (st.likeCount !== undefined) item.likes = Number(st.likeCount);
          }
        }
      }
    }

    const payload = { items: baseItems, nextPageToken: playlistData.nextPageToken || '' };
    setCache(cacheKey, payload);
    return res.json({ success: true, ...payload });
  } catch (e) {
    console.error('YouTube uploads proxy error:', e);
    return res.status(500).json({ success: false, message: 'YouTube proxy failed' });
  }
});

module.exports = router;
