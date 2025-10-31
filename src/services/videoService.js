const GlobalSettings = require('../models/GlobalSettings');
const Video = require('../models/Video');
const SyncState = require('../models/SyncState');
const crypto = require('crypto');
const VideoSourceConfig = require('../models/VideoSourceConfig');
const { decrypt } = require('../utils/crypto');

// In-memory cache
const cache = {
  facebook: { ts: 0, data: [] },
  instagram: { ts: 0, data: [] },
  feed: { ts: 0, data: [] },
};

const TTL_MS = 5 * 60 * 1000; // 5 minutes

const isFresh = (ts) => Date.now() - ts < TTL_MS;

async function getChannelHints() {
  try {
    const settings = await GlobalSettings.getCurrent();
    const links = settings?.socialLinks || {};
    return {
      facebookUrl: links.facebook || '',
      instagramUrl: links.instagram || '',
    };
  } catch {
    return { facebookUrl: '', instagramUrl: '' };
  }
}

// Helpers to map to common schema
function mapVideo({ id, platform, title, description = '', thumbnail, url, uploadDate, views = 0 }) {
  return { id, platform, title, description, thumbnail, url, uploadDate, views };
}


// Facebook videos via Graph API (requires pageId + access token)
async function fetchFacebookVideos({ pageId, accessToken, maxResults = 12 }) {
  if (isFresh(cache.facebook.ts)) return cache.facebook.data;
  const token = accessToken || process.env.FACEBOOK_ACCESS_TOKEN;
  const resolvedPageId = pageId || process.env.FACEBOOK_PAGE_ID || '';
  if (!token || !resolvedPageId) {
    cache.facebook = { ts: Date.now(), data: [] };
    return [];
  }
  try {
    const url = `https://graph.facebook.com/v17.0/${resolvedPageId}/videos?fields=id,description,created_time,permalink_url,thumbnails&limit=${maxResults}&access_token=${token}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Facebook API error ${res.status}`);
    const json = await res.json();
    const videos = (json.data || []).map(v => mapVideo({
      id: v.id,
      platform: 'facebook',
      title: v.description?.slice(0, 80) || 'Facebook Video',
      description: v.description || '',
      thumbnail: v.thumbnails?.data?.[0]?.uri || '',
      url: v.permalink_url,
      uploadDate: v.created_time,
      views: 0,
    }));
    cache.facebook = { ts: Date.now(), data: videos };
    return videos;
  } catch (e) {
    console.error('Facebook fetch error:', e.message);
    cache.facebook = { ts: Date.now(), data: [] };
    return [];
  }
}

// Instagram videos via Basic Display API (requires user token)
async function fetchInstagramVideos({ userId, accessToken, maxResults = 12 }) {
  if (isFresh(cache.instagram.ts)) return cache.instagram.data;
  const token = accessToken || process.env.INSTAGRAM_ACCESS_TOKEN;
  const resolvedUserId = userId || process.env.INSTAGRAM_USER_ID || 'me';
  if (!token) {
    cache.instagram = { ts: Date.now(), data: [] };
    return [];
  }
  try {
    // Fetch media and filter to video/reel types
    const url = `https://graph.instagram.com/${resolvedUserId}/media?fields=id,media_type,media_url,permalink,thumbnail_url,caption,timestamp&access_token=${token}&limit=${maxResults}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Instagram API error ${res.status}`);
    const json = await res.json();
    const videos = (json.data || [])
      .filter(m => m.media_type === 'VIDEO' || m.media_type === 'REEL')
      .map(m => mapVideo({
        id: m.id,
        platform: 'instagram',
        title: (m.caption || 'Instagram Video').slice(0, 80),
        description: m.caption || '',
        thumbnail: m.thumbnail_url || m.media_url,
        url: m.permalink,
        uploadDate: m.timestamp,
        views: 0,
      }));
    cache.instagram = { ts: Date.now(), data: videos };
    return videos;
  } catch (e) {
    console.error('Instagram fetch error:', e.message);
    cache.instagram = { ts: Date.now(), data: [] };
    return [];
  }
}

async function fetchFeed(opts = {}) {
  if (isFresh(cache.feed.ts)) return cache.feed.data;
  const cfg = await getActiveConfig();
  const [fb, ig] = await Promise.all([
    cfg.facebook.enabled ? fetchFacebookVideos({ pageId: cfg.facebook.pageId, accessToken: cfg.facebook.accessToken, maxResults: opts.maxResults || 12 }) : [],
    cfg.instagram.enabled ? fetchInstagramVideos({ userId: cfg.instagram.userId, accessToken: cfg.instagram.accessToken, maxResults: opts.maxResults || 12 }) : [],
  ]);
  const combined = [...fb, ...ig]
    .sort((a, b) => new Date(b.uploadDate) - new Date(a.uploadDate));
  cache.feed = { ts: Date.now(), data: combined };
  return combined;
}

module.exports = {
  fetchFacebookVideos,
  fetchInstagramVideos,
  fetchFeed,
  getActiveConfig,
  enrichVideoMetadata,
  syncAllVideos: async (opts = {}) => {
    const cfg = await getActiveConfig();
    const [fb, ig] = await Promise.all([
      cfg.facebook.enabled ? fetchFacebookVideos({ pageId: cfg.facebook.pageId, accessToken: cfg.facebook.accessToken, maxResults: opts.maxResults || 50 }) : [],
      cfg.instagram.enabled ? fetchInstagramVideos({ userId: cfg.instagram.userId, accessToken: cfg.instagram.accessToken, maxResults: opts.maxResults || 50 }) : [],
    ]);
    const items = [...fb, ...ig];

    const results = { upserted: 0, updated: 0, skipped: 0, total: items.length };
    for (const v of items) {
      const hash = crypto.createHash('sha1').update([
        v.platform, v.id, v.title || '', v.description || '', v.thumbnail || '', v.url || '', v.uploadDate || ''
      ].join('|')).digest('hex');
      const doc = {
        source: v.platform,
        sourceId: v.id,
        title: v.title || '',
        description: v.description || '',
        thumbnailUrl: v.thumbnail || '',
        permalinkUrl: v.url || '',
        embedHtml: '',
        publishedAt: v.uploadDate ? new Date(v.uploadDate) : null,
        durationSeconds: v.durationSeconds || 0,
        hash,
      };

      const existing = await Video.findOne({ 
        where: { 
          source: doc.source, 
          sourceId: doc.sourceId 
        } 
      });
      if (!existing) {
        await Video.create(doc);
        results.upserted++;
      } else {
        if (existing.hash !== hash) {
          await Video.update(doc, { 
            where: { id: existing.id } 
          });
          results.updated++;
        } else {
          results.skipped++;
        }
      }
    }

    await SyncState.upsert(
      { 
        key: 'videos:lastSync',
        lastSyncAt: new Date(), 
        meta: JSON.stringify({ counts: results })
      }
    );

    return results;
  }
};

async function getActiveConfig() {
  const cfg = await VideoSourceConfig.findOne({ where: { key: 'default' } });
  if (!cfg) return { facebook: { enabled: false, pageId: '', accessToken: '' }, instagram: { enabled: false, userId: '', accessToken: '' } };
  const resolved = {
    facebook: { enabled: !!cfg.facebook?.enabled, pageId: cfg.facebook?.pageId || process.env.FACEBOOK_PAGE_ID || '', accessToken: '' },
    instagram: { enabled: !!cfg.instagram?.enabled, userId: cfg.instagram?.userId || process.env.INSTAGRAM_USER_ID || '', accessToken: '' },
  };
  if (cfg.facebook?.accessTokenEnc) {
    try { resolved.facebook.accessToken = decrypt(cfg.facebook.accessTokenEnc); } catch {}
  } else if (process.env.FACEBOOK_ACCESS_TOKEN) {
    resolved.facebook.accessToken = process.env.FACEBOOK_ACCESS_TOKEN;
  }
  if (cfg.instagram?.accessTokenEnc) {
    try { resolved.instagram.accessToken = decrypt(cfg.instagram.accessTokenEnc); } catch {}
  } else if (process.env.INSTAGRAM_ACCESS_TOKEN) {
    resolved.instagram.accessToken = process.env.INSTAGRAM_ACCESS_TOKEN;
  }
  return resolved;
}

// Try to enrich a video by URL: derive thumbnail/title/permalink if possible
async function enrichVideoMetadata({ url, source }) {
  const result = { thumbnailUrl: '', title: '', permalinkUrl: '' };
  const cleanUrl = String(url || '').trim();
  if (!cleanUrl) return result;

  try {
    if (source === 'youtube') {
      // Derive YouTube ID and thumbnail
      let id = null;
      try {
        const u = new URL(cleanUrl);
        if (u.hostname.includes('youtu.be')) {
          id = u.pathname.split('/').filter(Boolean)[0] || null;
        } else {
          id = u.searchParams.get('v');
        }
      } catch {}
      if (id) {
        result.thumbnailUrl = `https://img.youtube.com/vi/${id}/hqdefault.jpg`;
        result.title = 'YouTube Video';
        result.permalinkUrl = cleanUrl;
        return result;
      }
    }

    if (source === 'instagram') {
      // Prefer official Instagram oEmbed if a token is configured
      try {
        const cfg = await getActiveConfig();
        const token = cfg.instagram?.accessToken || process.env.INSTAGRAM_OEMBED_TOKEN || '';
        if (token) {
          const oembedUrl = `https://graph.facebook.com/v17.0/instagram_oembed?url=${encodeURIComponent(cleanUrl)}&access_token=${encodeURIComponent(token)}`;
          const res = await fetch(oembedUrl, { headers: { 'Accept': 'application/json' } });
          if (res.ok) {
            const data = await res.json();
            if (data?.thumbnail_url) result.thumbnailUrl = data.thumbnail_url;
            if (data?.author_name) result.title = data.author_name;
            result.permalinkUrl = cleanUrl;
            if (result.thumbnailUrl) return result;
          }
        }
      } catch (e) {
        // Continue to OG scraping fallback
      }

      // Fallback: try to scrape OpenGraph metadata for thumbnail
      try {
        const res = await fetch(cleanUrl, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
          }
        });
        if (res.ok) {
          const html = await res.text();
          const ogImg = /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)/i.exec(html)?.[1]
            || /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i.exec(html)?.[1];
          const ogTitle = /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)/i.exec(html)?.[1]
            || /<title>([^<]+)<\/title>/i.exec(html)?.[1];
          if (ogImg) result.thumbnailUrl = ogImg;
          if (ogTitle) result.title = ogTitle;
          result.permalinkUrl = cleanUrl;
        }
      } catch {}
      return result;
    }

    // Generic OG fallback for unknown/other
    try {
      const res = await fetch(cleanUrl, { headers: { 'Accept': 'text/html', 'User-Agent': 'Mozilla/5.0' } });
      if (res.ok) {
        const html = await res.text();
        const ogImg = /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)/i.exec(html)?.[1];
        const ogTitle = /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)/i.exec(html)?.[1];
        if (ogImg) result.thumbnailUrl = ogImg;
        if (ogTitle) result.title = ogTitle;
        result.permalinkUrl = cleanUrl;
      }
    } catch {}
  } catch {}

  return result;
}
