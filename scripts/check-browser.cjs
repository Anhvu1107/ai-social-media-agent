'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright-core');
const { checkAuthor, requireEmptyMedia } = require('../lib/guard.cjs');

async function check() {
  const opts = process.env.BROWSER_PATH
    ? { executablePath: process.env.BROWSER_PATH }
    : { channel: 'chrome' };
  const browser = await chromium.launch({ ...opts, headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1050 } });
    const requests = [],
      errors = [];
    await context.route(/^https?:/, (r) => {
      requests.push(r.request().url());
      return r.abort();
    });
    const p = await context.newPage();
    p.setDefaultTimeout(6000);
    p.on('pageerror', (err) => errors.push(err.message));
    await p.goto(pathToFileURL(path.resolve('index.html')).href);
    const initial = await p.locator('#art').evaluate((el) => el.toDataURL());
    await p.uncheck('#brand');
    assert.notEqual(await p.locator('#art').evaluate((el) => el.toDataURL()), initial);
    await p.check('#brand');
    await p.setInputFiles('#file', {
      name: 'unknown.png',
      mimeType: 'image/png',
      buffer: Buffer.from(initial.split(',')[1], 'base64'),
    });
    await p.waitForFunction(() => document.querySelector('#product').value === '');
    assert.ok(await p.isDisabled('#run'));
    await p.click('[data-id=journal]');
    await p.selectOption('#tone', 'short');
    assert.match(await p.inputValue('#copy'), /96 pages/);
    await p.click('#run');
    await p.waitForSelector('#review:visible');
    await p.click('#yes');
    assert.match(await p.innerText('#run'), /Resume 1 remaining/);
    await p.click('#run');
    await p.waitForSelector('text=All destinations delivered');
    assert.equal(await p.locator('#targets .posted').count(), 3);
    const exportFile = p.waitForEvent('download');
    await p.click('#download');
    const file = await exportFile;
    const journal = JSON.parse(require('node:fs').readFileSync(await file.path(), 'utf8'));
    assert.equal(journal.entries.filter((e) => e.status === 'sending').length, 3);
    await p.click('#reset');
    for (const width of [390, 768, 1024, 1440]) {
      await p.setViewportSize({ width, height: 900 });
      assert.ok(
        await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        String(width)
      );
    }
    // An offline composer fixture exercises the same preflight checks as the desktop worker.
    const fixture = await context.newPage();
    await fixture.setContent(
      '<article role=dialog><a href="https://www.facebook.com/sample.user">Author</a><div contenteditable="true"></div><img width=80 height=80 alt="Old attachment"></article>'
    );
    const dialog = fixture.locator('article');
    await checkAuthor(dialog, 'sample.user');
    await assert.rejects(checkAuthor(dialog, 'another.user'), /does not match/);
    await assert.rejects(requireEmptyMedia(dialog), /previous attachment/);
    assert.deepEqual(errors, []);
    assert.deepEqual(requests, []);
    console.log('Browser checks passed. Four viewport widths, zero external HTTP requests.');
  } finally {
    await browser.close();
  }
}
check().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
