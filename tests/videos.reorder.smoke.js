// Simple smoke test for multi-source listing and reorder endpoint
// Run with: node tests/videos.reorder.smoke.js (ensure server running, set AUTH_TOKEN env for admin)

import fetch from 'node-fetch';

const BASE = process.env.BASE_URL || 'http://localhost:4001';
const TOKEN = process.env.AUTH_TOKEN; // supply a valid admin JWT

async function api(path, opts={}) {
  const headers = { 'Content-Type': 'application/json', ...(opts.headers||{}) };
  if (TOKEN) headers.Authorization = `Bearer ${TOKEN}`;
  const res = await fetch(BASE + path, { ...opts, headers });
  let data = null; try { data = await res.json(); } catch { /* ignore */ }
  if (!res.ok) {
    console.error('Request failed', path, res.status, data);
    throw new Error('Request failed: '+ path);
  }
  return data;
}

(async () => {
  try {
    console.log('Listing facebook+instagram (may be empty)...');
    const list = await api('/api/videos?sources=facebook,instagram&sort=manual');
    console.log('Count:', list.items.length);

    if (list.items.length >= 2 && TOKEN) {
      console.log('Testing reorder reversal of first two items...');
      const a = list.items[0];
      const b = list.items[1];
      const payload = [
        { id: a._id, sortOrder: (b.sortOrder || 0) - 1 },
        { id: b._id, sortOrder: (a.sortOrder || 0) + 1 }
      ];
      const result = await api('/api/videos/reorder/bulk', { method: 'PUT', body: JSON.stringify({ items: payload }) });
      console.log('Reorder updated:', result.updated);
    } else {
      console.log('Skip reorder test (need >=2 items and AUTH_TOKEN)');
    }

    console.log('Done.');
  } catch (e) {
    console.error('Smoke test failed', e);
    process.exit(1);
  }
})();
