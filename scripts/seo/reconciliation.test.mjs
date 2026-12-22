import test from 'node:test';
import assert from 'node:assert/strict';
import { legacyModels, auditProductQuality } from './product-quality.mjs';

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
