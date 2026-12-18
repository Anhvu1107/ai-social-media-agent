'use strict';
const $ = (id) => document.getElementById(id);
const { catalog, match, write, groups, createBatch } = postroom;
const labels = {
  waiting: 'Queued',
  sending: 'Sending…',
  posted: 'Delivered',
  pending: 'In review',
  uncertain: 'Check receipt',
  cleared: 'Retry ready',
  stopped: 'Stopped',
};
const byKey = (k) => catalog.find((p) => p.key === k);
let sample = catalog[0],
  image = null,
  batch = null,
  working = false,
  unconfirmed = null;
function el(tag, text, cls = '') {
  const n = document.createElement(tag);
  n.textContent = text;
  n.className = cls;
  return n;
}
function log(message) {
  const row = el('li', message);
  row.prepend(el('time', new Date().toLocaleTimeString('en-GB')));
  $('events').prepend(row);
}
function save(blob, name) {
  const url = URL.createObjectURL(blob),
    a = document.createElement('a');
  a.download = name;
  a.href = url;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
function preview() {
  const item = byKey($('product').value);
  $('copy').value = item ? write(item, $('tone').value) : '';
  artwork($('art'), item, $('brand').checked, image);
  $('art').setAttribute('aria-label', item?.title || 'Local image');
  $('count').textContent = $('copy').value.length + ' / 900';
  $('run').disabled = !item;
}
function select(item) {
  image?.close();
  image = null;
  sample = item;
  $('product').value = item.key;
  $('file').value = '';
  $('hint').textContent = 'Images stay in this tab.';
  document
    .querySelectorAll('.item')
    .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === item.key)));
  preview();
}
$('product').add(new Option('Select a product', ''));
for (const item of catalog) {
  const btn = el('button', '', 'item');
  btn.dataset.id = item.key;
  const thumb = el('canvas', '');
  thumb.width = 180;
  thumb.height = 137;
  artwork(thumb, item, false);
  const text = el('div', item.title);
  text.append(el('small', item.key + '.png'));
  btn.append(thumb, text);
  btn.onclick = () => select(item);
  $('items').append(btn);
  $('product').add(new Option(item.title, item.key));
}
$('product').onchange = () => {
  if (image) preview();
  else select(byKey($('product').value) || sample);
};
$('tone').onchange = preview;
$('brand').onchange = () => artwork($('art'), byKey($('product').value), $('brand').checked, image);
$('copy').oninput = () => {
  $('count').textContent = $('copy').value.length + ' / 900';
  $('run').disabled = !$('copy').value.trim() || !$('product').value;
};
$('file').onchange = async () => {
  const f = $('file').files[0];
  if (!f || batch) return;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type) || f.size > 12000000) {
    $('hint').textContent = 'Use a PNG, JPG or WebP up to 12 MB.';
    return;
  }
  $('run').disabled = true;
  try {
    const next = await createImageBitmap(f, { imageOrientation: 'from-image' });
    if ($('file').files[0] !== f || batch) {
      next.close();
      return;
    }
    image?.close();
    image = next;
    const hit = match(f.name);
    $('hint').textContent = hit
      ? 'Matched the filename locally.'
      : 'Choose the product to continue.';
    document.querySelectorAll('.item').forEach((b) => b.setAttribute('aria-pressed', 'false'));
    $('product').value = hit?.key || '';
    preview();
  } catch {
    $('hint').textContent = 'This image could not be decoded.';
    preview();
  }
};
$('save').onclick = () => $('art').toBlob((blob) => save(blob, 'postroom-preview.png'));
$('download').onclick = () =>
  save(
    new Blob([JSON.stringify(batch.snapshot(), null, 2)], { type: 'application/json' }),
    'delivery.json'
  );
function render() {
  const state = batch?.state() || deliveryProgress(groups, [], 'none');
  const done = state.targets.filter((t) => ['posted', 'pending'].includes(t.status)).length;
  $('targets').replaceChildren(
    ...state.targets.map((t) => {
      const row = el('div', '', 'target');
      row.append(
        el(
          'b',
          t.name
            .split(' ')
            .map((word) => word[0])
            .join('')
        ),
        el('span', t.name),
        el('small', labels[t.status], t.status)
      );
      return row;
    })
  );
  $('total').textContent = done + ' / ' + groups.length + ' delivered';
  $('phase').textContent = working
    ? 'Sending'
    : state.blocked
      ? 'Paused'
      : done === groups.length
        ? 'Complete'
        : batch
          ? 'Resumable'
          : 'Ready';
  $('phase').className = 'badge' + (state.blocked && !working ? ' warn' : '');
  unconfirmed = state.targets.find((t) => t.status === 'uncertain');
  $('review').hidden = !unconfirmed || working;
  $('run').hidden = !$('review').hidden;
  $('run').disabled = working || (!state.waiting.length && !!batch);
  $('run').textContent = working
    ? 'Simulating…'
    : !batch
      ? 'Run simulation  →'
      : done === groups.length
        ? 'All destinations delivered'
        : 'Resume ' + state.waiting.length + ' remaining  →';
  $('help').textContent = working
    ? 'Processing one destination at a time.'
    : unconfirmed
      ? 'Did the second destination receive the post? Choose the simulated result.'
      : done === groups.length
        ? 'Finished. Export the delivery log or start another run.'
        : batch
          ? 'Only destinations without a confirmed receipt will be retried.'
          : $('fault').checked
            ? 'The second destination will time out. Review it before the last delivery.'
            : 'All three destinations will return a successful receipt.';
  $('fault').disabled = !!batch;
  $('download').disabled = !batch || working;
  $('reset').disabled = working;
  document
    .querySelectorAll('.compose input,.compose button,select,textarea')
    .forEach((e) => (e.disabled = !!batch));
  document.body.classList.toggle('locked', !!batch);
}
$('fault').onchange = () => {
  render();
  if (!$('product').value || !$('copy').value.trim()) $('run').disabled = true;
};
$('run').onclick = async () => {
  if (working) return;
  if (!batch) {
    if (!$('product').value || !$('copy').value.trim()) return;
    $('events').replaceChildren();
    batch = createBatch({
      id: crypto.randomUUID(),
      asset: $('product').value,
      caption: $('copy').value,
      persist: (s) => {
        const x = s.entries[0];
        log(groups.find((g) => g.id === x.groupId).name + ' · ' + labels[x.status]);
        render();
      },
    });
  }
  working = true;
  render();
  try {
    await batch.run(async ({ target }) => {
      await new Promise((r) => setTimeout(r, 820));
      if (
        $('fault').checked &&
        target.id === 'makers' &&
        batch.snapshot().entries.filter((e) => e.groupId === target.id && e.status === 'sending')
          .length === 1
      )
        throw Error('Lost receipt');
      return 'posted';
    });
  } finally {
    working = false;
    render();
  }
};
$('yes').onclick = () => batch.settle(unconfirmed.id, true);
$('no').onclick = () => batch.settle(unconfirmed.id, false);
$('reset').onclick = () => {
  batch = null;
  $('tone').value = 'warm';
  $('brand').checked = $('fault').checked = true;
  $('events').replaceChildren(el('li', 'Ready for another local run.'));
  select(catalog[0]);
  render();
};
const updateSlot = () => {
  $('next').textContent = slots.label(
    slots.next({ days: [1, 2, 3, 4, 5], times: ['08:30', '14:00', '17:30'] }, [])[0]
  );
};
updateSlot();
setInterval(updateSlot, 30000);
select(sample);
render();
