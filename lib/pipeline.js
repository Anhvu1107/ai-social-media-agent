'use strict';

const postroom = (() => {
  const progress =
    typeof module === 'undefined' ? deliveryProgress : require('./progress.js').deliveryProgress;
  const catalog = [
    {
      key: 'bottle',
      title: 'Trail bottle',
      hints: ['bottle', 'canteen', 'flask', 'tumbler', 'hydration'],
      headline: 'Leave room for a longer walk.',
      fact: 'A powder-coated steel bottle with a loop cap and a 600 ml capacity.',
      detail: 'The wide opening makes it easy to refill between stops.',
    },
    {
      key: 'journal',
      title: 'Field journal',
      hints: ['journal', 'notebook', 'stationery', 'paper', 'sketchbook'],
      headline: 'Put a little space between you and the screen.',
      fact: 'This pocket journal holds 96 pages of uncoated paper.',
      detail: 'A stitched binding lets the pages sit flat while you sketch.',
    },
    {
      key: 'bag',
      title: 'Market tote',
      hints: ['bag', 'tote', 'canvas', 'carryall', 'shopper'],
      headline: 'From the market to the library in one trip.',
      fact: 'A cotton canvas tote with an inside pocket for small essentials.',
      detail: 'Long handles leave your hands free for the ride home.',
    },
  ];
  const groups = [
    { id: 'field', name: 'Field Notes' },
    { id: 'makers', name: 'Makers Club' },
    { id: 'objects', name: 'Object Journal' },
  ];

  function match(name) {
    const words = name
      .toLowerCase()
      .replace(/\.[^.]+$/, '')
      .split(/[^a-z]+/);
    const hits = catalog.filter((item) => item.hints.some((token) => words.includes(token)));
    return hits.length === 1 ? hits[0] : null;
  }
  function write(item, tone) {
    if (!item) throw Error('Select a product first.');
    if (tone === 'short') return item.title + '\n\n' + item.fact;
    if (tone === 'detail')
      return item.title + ' · Design notes\n\n' + item.fact + ' ' + item.detail;
    return item.headline + '\n\n' + item.fact + ' ' + item.detail;
  }
  // A journal is written before every simulated side effect. A missing receipt
  // blocks retries until a human settles the unknown result.
  function createBatch({ id, caption, asset, targets = groups, entries = [], persist = () => {} }) {
    if (
      !id ||
      !caption?.trim() ||
      !asset ||
      !targets.length ||
      new Set(targets.map((t) => t.id)).size !== targets.length
    )
      throw Error('Invalid batch.');
    const history = entries.map((e) => ({ ...e }));
    const snapshot = () => ({
      id,
      asset,
      caption,
      targets,
      entries: history.map((e) => ({ ...e })),
    });
    const state = () => progress(targets, history, id);
    let running = false;
    function record(groupId, status) {
      history.unshift({ batchId: id, groupId, status, at: Date.now() });
      try {
        persist(snapshot());
      } catch (e) {
        history.shift();
        throw e;
      }
    }
    function settle(groupId, confirmed) {
      if (running || typeof confirmed !== 'boolean') throw Error('Review the receipt first.');
      const row = state().targets.find((t) => t.id === groupId);
      if (!['sending', 'uncertain'].includes(row?.status))
        throw Error('Only unresolved deliveries can be reviewed.');
      record(groupId, confirmed ? 'posted' : 'cleared');
    }
    async function run(send) {
      if (running || state().blocked) throw Error('Delivery is locked.');
      running = true;
      try {
        for (const target of state().waiting) {
          record(target.id, 'sending');
          let response;
          try {
            response = await send({ target, caption, asset });
          } catch {
            response = 'uncertain';
          }
          const status = ['posted', 'pending', 'stopped'].includes(response)
            ? response
            : 'uncertain';
          record(target.id, status);
          if (status === 'uncertain' || status === 'stopped') break;
        }
        return state();
      } finally {
        running = false;
      }
    }
    return { run, state, snapshot, settle };
  }
  return { catalog, groups, match, write, createBatch };
})();
if (typeof module !== 'undefined') module.exports = postroom;
