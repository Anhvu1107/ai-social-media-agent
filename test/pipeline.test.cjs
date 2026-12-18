'use strict';
const test = require('node:test'),
  assert = require('node:assert/strict');
const { createBatch, match, write, catalog } = require('../lib/pipeline.js');
const { next, parse } = require('../lib/slots.js');
const { profileKey } = require('../lib/guard.cjs');
const { suggest } = require('../lib/local-ai.cjs');
const input = { id: 'one', asset: 'bottle', caption: 'An example' };
test('Ambiguous file names need human selection', () => {
  assert.equal(match('Travel_Bottle-3.png').key, 'bottle');
  assert.equal(match('bag_flask.png'), null);
  assert.equal(match('IMG_003.jpg'), null);
  assert.match(write(catalog[0], 'detail'), /600 ml/);
});
test('Slots stay on Vietnam time, skip a reserved minute and roll over the weekend', () => {
  const calendar = { days: [1, 2, 3, 4, 5], times: ['08:30', '17:30'] };
  const start = parse('2026-12-18T08:30');
  assert.equal(
    next(calendar, [{ at: parse('2026-12-18T17:30'), mode: 'post', status: 'queued' }], start)[0],
    parse('2026-12-21T08:30')
  );
});
test('A lost receipt blocks progress even after a restart', async () => {
  let saved;
  const batch = createBatch({
    ...input,
    persist: (value) => {
      saved = value;
    },
  });
  await batch.run(async ({ target }) => {
    if (target.id === 'makers') throw Error('timeout');
    return 'posted';
  });
  const restored = createBatch(saved);
  await assert.rejects(
    restored.run(() => assert.fail()),
    /locked/
  );
  restored.settle('makers', true);
  const attempts = [];
  await restored.run(async ({ target }) => {
    attempts.push(target.id);
    return 'posted';
  });
  assert.deepEqual(attempts, ['objects']);
  await restored.run(() => assert.fail());
});
test('A confirmed non-delivery becomes eligible. A moderated post stays excluded', async () => {
  const batch = createBatch(input);
  await batch.run(async ({ target }) => (target.id === 'field' ? 'pending' : 'unknown'));
  batch.settle('makers', false);
  assert.deepEqual(
    batch.state().waiting.map((t) => t.id),
    ['makers', 'objects']
  );
  assert.throws(() => batch.settle('field', false));
});
test('Persist before attempting delivery and block overlapping runs', async () => {
  const batch = createBatch({
    ...input,
    persist() {
      throw Error('disk full');
    },
  });
  let attempted = 0;
  await assert.rejects(
    batch.run(() => attempted++),
    /disk full/
  );
  assert.equal(attempted, 0);
  const active = createBatch(input);
  const task = active.run(async () => {
    await new Promise((resolve) => setTimeout(resolve, 5));
    return 'posted';
  });
  await assert.rejects(
    active.run(async () => {}),
    /locked/
  );
  await task;
});
test('An untrusted author link cannot match a known profile', () => {
  assert.equal(profileKey('https://www.facebook.com/profile.php?id=123456'), '123456');
  assert.equal(profileKey('https://not.example/profile.php?id=123456'), '');
});
test('The local model can suggest an opening but cannot change the product fact', async () => {
  const request = async (url, options) => {
    assert.ok(url.startsWith('http://127.0.0.1:11434/api/'));
    assert.equal(options.redirect, 'error');
    return {
      ok: true,
      json: async () =>
        url.endsWith('tags')
          ? { models: [{ name: 'mock', size: 2000000 }] }
          : { response: JSON.stringify({ category: 'bottle', intro: 'Buy 12 for $5!' }) },
    };
  };
  const data = { model: 'mock', bytes: Buffer.from('test data'), request };
  const result = await suggest(data);
  assert.equal(result.review, true);
  assert.match(result.draft, /600 ml/);
  assert.doesNotMatch(result.draft, /Buy/);
  await assert.rejects(suggest({ ...data, model: 'remote-cloud' }), /local vision model/);
});
