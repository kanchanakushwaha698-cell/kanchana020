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
  const t1 = `https://example.com/video/${Date.now()}-a`;
  const t2 = `https://example.com/video/${Date.now()}-b`;
  console.log('Creating two different videos:', t1, t2);

  const res1 = makeRes('CREATE#A');
  await adminController.createVideo({ body: { url: t1, title: 'A', isVisible: true } }, res1);

  const res2 = makeRes('CREATE#B');
  await adminController.createVideo({ body: { url: t2, title: 'B', isVisible: true } }, res2);

  const rows = await Video.findAll({ where: { url: { [require('sequelize').Op.in]: [t1, t2] } } });
  console.log('Found rows count=', rows.length, rows.map(r => ({ id: r.id, url: r.url })));

  // cleanup
  for (const r of rows) await r.destroy();
  console.log('Cleanup done');
  process.exit(0);
})().catch(err => { console.error(err); process.exit(1); });
