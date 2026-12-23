import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { assertRevisionBaseline } from './release-v3.mjs';
import { legacyModels, auditProductQuality } from './product-quality.mjs';

const load = name => readFileSync(new URL('../../data/seo/' + name, import.meta.url), 'utf8');
const snapshot = JSON.parse(load('products.release-v3.json'));
const map = JSON.parse(load('product-url-map.generated.json'));
const history = load('products.generated.json').replaceAll('\r\n', '\n');

for (const [ending, input] of [['LF', history], ['CRLF', history.replaceAll('\n', '\r\n')]]) {
  test('V3 baseline accepts ' + ending, () => assertRevisionBaseline(snapshot, input, map));
}

test('V3 rejects edited product data even with CRLF', () => {
  const id = JSON.parse(history).products[0].id;
  const edited = history.replace(JSON.stringify(id), JSON.stringify(id + '-edited'));
  assert.notEqual(edited, history);
  assert.throws(() => assertRevisionBaseline(snapshot, edited.replaceAll('\n', '\r\n'), map), /reconciliation required: baseline/);
});

test('V3 rejects edited URL mapping', () => {
  const edited = structuredClone(map);
  edited[snapshot.products[0].id].url += '-edited';
  assert.throws(() => assertRevisionBaseline(snapshot, history, edited), /reconciliation required: baseline/);
});

for (const [id, rule] of legacyModels) {
  test('legacy mapping is exact: ' + id, () => {
    const product = { id, brand: 'Toshiba', model: rule.model, size: rule.size };
    const entry = { url: rule.url, slug: rule.url.split('/')[2].split('.')[0] };
    const issues = (changes, route = entry) => auditProductQuality([{ ...product, ...changes }], { [id]: route }).identityIssues;
    assert.deepEqual(issues({}), []);
    for (const change of [{ size: '32 inch' }, { model: '43OTHER' }, { brand: 'LG' }, { id: id + '-copy' }]) {
      assert.ok(issues(change).length);
    }
    assert.ok(issues({}, { ...entry, url: '/wrong' }).length);
  });
}
