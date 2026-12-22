import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '../..');
const read = (name) => readFileSync(resolve(root, name), 'utf8');

test('optimized brand and mascot assets are separate from originals and small', () => {
  for (const file of ['assets/anh-minh-logo-256.webp', 'assets/anh-minh-chatbot-256.webp', 'favicon.ico']) {
    assert.ok(existsSync(resolve(root, file)), `missing ${file}`);
    assert.ok(statSync(resolve(root, file)).size < 100 * 1024, `${file} too large`);
  }
  assert.ok(existsSync(resolve(root, 'Use_the_uploaded_image_as_202605051008.jpeg')));
  assert.ok(existsSync(resolve(root, 'linh vật AM.jpeg')));
});

test('home and service headers use optimized logo while structured data keeps original identity', () => {
  for (const file of ['index.html', 'sua-tivi.html', 'thu-hu-doi-moi.html', 'tivi-cu-da-nang.html']) {
    const html = read(file);
    assert.match(html, /src="assets\/anh-minh-logo-256\.webp"/);
    assert.match(html, /rel="icon" href="\/favicon\.ico"/);
  }
  assert.match(read('index.html'), /https:\/\/www\.anhminhstore\.io\.vn\/Use_the_uploaded_image_as_202605051008\.jpeg/);
  assert.match(read('chatbot.js'), /assets\/anh-minh-chatbot-256\.webp/);
});
