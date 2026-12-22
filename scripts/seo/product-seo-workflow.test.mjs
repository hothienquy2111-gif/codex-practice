import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { repositoryRoot } from './product-seo-utils.mjs';
import { validateProductSeoWorkflowSource } from './validate-product-seo-workflow.mjs';

const workflowPath = join(repositoryRoot, '.github', 'workflows', 'product-seo-sync.yml');

test('workflow validator accepts the catalog-collapse inputs already declared in YAML', async () => {
  const source = await readFile(workflowPath, 'utf8');
  assert.deepEqual(validateProductSeoWorkflowSource(source), []);
});

test('workflow validator accepts Windows CRLF line endings', async () => {
  const source = (await readFile(workflowPath, 'utf8')).replace(/\n/g, '\r\n');
  assert.deepEqual(validateProductSeoWorkflowSource(source), []);
});

test('workflow validator rejects missing catalog-collapse inputs', async () => {
  const source = (await readFile(workflowPath, 'utf8'))
    .replace(/      allow_catalog_collapse:[\s\S]*?      catalog_override_reason:[\s\S]*?\n(?=  schedule:)/, '');
  const errors = validateProductSeoWorkflowSource(source);
  assert.ok(errors.some((error) => error.includes('allow_catalog_collapse')));
  assert.ok(errors.some((error) => error.includes('catalog_override_reason')));
});
