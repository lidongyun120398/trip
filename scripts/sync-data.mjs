import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const source = 'docs/prototypes';
const assets = 'apps/web/public/atlas';
const generated = 'apps/api/prisma/generated';
const context = { window: {} };
for (const filename of ['guide-data', 'geo-data', 'map-places', 'city-lines', 'zhangzhou-districts']) {
  const file = path.join(source, 'data', filename + '.js');
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), context, { filename: file });
}
const { GUIDE_DATA, ...atlas } = context.window;
const { entries } = GUIDE_DATA;
assert.equal(entries.length, 105);
assert.equal(new Set(entries.map(row => row.id)).size, 105);
assert.equal(new Set(entries.map(row => row.category)).size, 45);
const totals = [0, 0, 0];
for (const row of entries) {
  assert.ok(row.name.trim() && row.category.trim() && row.parts.length === 3);
  assert.equal(row.mentions, row.parts.reduce((sum, count) => sum + count, 0));
  row.parts.forEach((count, index) => {
    assert.ok(Number.isInteger(count) && count >= 0);
    totals[index] += count;
  });
}
assert.deepEqual(totals, [38, 4, 209]);
const districts = atlas.ZHANGZHOU_DISTRICTS.map(([code, name]) => ({ code, name }));
assert.equal(districts.length, 11);
assert.ok(districts.every(({ code }) => atlas.ZHANGZHOU_SHAPES.some(([id]) => code === id)));
assert.equal(atlas.GUIDE_GEO.zhangzhou.properties.adcode, 350600);
fs.mkdirSync(generated, { recursive: true });
fs.mkdirSync(assets, { recursive: true });
fs.writeFileSync(path.join(generated, 'guide-data.json'), JSON.stringify({ entries, districts }));
fs.writeFileSync(path.join(assets, 'geometry.json'), JSON.stringify(atlas));
for (const file of ['prototype.css', 'fonts']) {
  fs.cpSync(path.join(source, 'assets', file), path.join(assets, file), { recursive: true });
}
console.log('漳州：105 家，45 类，251 次独立提及（' + totals.join(' / ') + '），11 个区县。');
