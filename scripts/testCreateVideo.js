require('dotenv').config();
const { Video } = require('../src/models');
const adminController = require('../src/controllers/adminController');

function makeRes(label){
  return {
    statusCode: 200,
    payload: null,
    status(code){ this.statusCode = code; return this; },
    json(obj){ this.payload = obj; console.log(`[${label}]`, 'status=', this.statusCode, 'payload=', JSON.stringify(obj)); }
  };
}

(async () => {
  const testUrl = `https://example.com/video/${Date.now()}`;
  console.log('Testing createVideo with URL:', testUrl);

  // 1st call: should create -> 201 success
  const req1 = { body: { url: testUrl, title: 'Test Clip', isVisible: true } };
  const res1 = makeRes('CREATE#1');
  await adminController.createVideo(req1, res1);

  // 2nd call: should be idempotent -> 200 success duplicated
  const req2 = { body: { url: testUrl, title: 'Test Clip', isVisible: true } };
  const res2 = makeRes('CREATE#2');
  await adminController.createVideo(req2, res2);

  // Cleanup the created row
  const v = await Video.findOne({ where: { url: testUrl } });
  if (v) { await v.destroy(); console.log('Cleaned up test video id=', v.id); }

  process.exit(0);
})().catch(err => { console.error(err); process.exit(1); });
