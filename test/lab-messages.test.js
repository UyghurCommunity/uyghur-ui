import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { renderMessages, defaultMessageValues, messageExamples, bindMessageLab } from '../docs/lab-messages.js';
import { renderLabPage } from '../docs/lab-page.js';
import { siteSearchEntries } from '../docs/site-shell.js';

const FSI = '⁨', PDI = '⁩';
const text = (values) => Object.fromEntries(renderMessages(values).map((r) => [r.id, r.text]));

test('message demo gives each value the right suffix', () => {
  assert.deepEqual(text(defaultMessageValues), {
    saved: 'ھۆججەتلەرگە ساقلاندى',
    unread: '3 يېڭى ئۇچۇر',
    more: '3 تىن ئارتۇق كىشى قاتناشتى',
    weather: `قەشقەرنىڭ ھاۋا تېمپېراتۇرىسى نۆلدىن تۆۋەن بەش گرادۇس (${FSI}-5${PDI} °C)`,
    route: 'ئۈرۈمچى ۋە قەشقەرگە بارىمىز',
  });
  const changed = text({ folder: 'رەسىملەر', count: 0, city: 'غۇلجا', temperature: 12 });
  assert.equal(changed.saved, 'رەسىملەرگە ساقلاندى');
  assert.equal(changed.unread, 'يېڭى ئۇچۇر يوق');
  assert.equal(changed.weather, 'غۇلجىنىڭ ھاۋا تېمپېراتۇرىسى ئون ئىككى گرادۇس (12 °C)');
  assert.equal(changed.route, 'ئۈرۈمچى ۋە غۇلجىغا بارىمىز');
});

test('Latin names are isolated and flagged; bad input gives a message, not an exception', () => {
  const [saved] = renderMessages({ ...defaultMessageValues, folder: 'Dropbox' });
  assert.equal(saved.text, `${FSI}Dropbox${PDI} غا ساقلاندى`);
  assert.equal(saved.notes.length, 1);
  const broken = renderMessages({ ...defaultMessageValues, folder: '  ', count: NaN });
  assert.ok(broken.find((r) => r.id === 'saved').error);
  assert.ok(broken.find((r) => r.id === 'unread').error);
  assert.equal(broken.find((r) => r.id === 'route').error, '');
});

test('Lab page renders the demo statically, links it, and indexes it for search', () => {
  const html = renderLabPage();
  assert.ok(html.includes('id="lab-messages"') && html.includes('href="#lab-messages"'));
  assert.ok(html.includes('<script type="module" src="docs/lab-messages.js"></script>'));
  for (const result of renderMessages(defaultMessageValues)) assert.ok(html.includes(`data-message-output="${result.id}">${result.text.replace(/"/g, '&quot;')}</p>`), result.id);
  assert.equal(messageExamples.length, (html.match(/data-message-note=/g) ?? []).length);
  assert.ok(siteSearchEntries.some((entry) => entry.href === 'lab.html#lab-messages'));
});

test('binding updates outputs on input and stops after destroy', () => {
  const listeners = new Map();
  const nodes = new Map();
  const node = (key, props = {}) => { const n = { textContent: '', hidden: false, value: '', classList: { values: new Set(), toggle(name, on) { on ? this.values.add(name) : this.values.delete(name); } }, ...props }; nodes.set(key, n); return n; };
  for (const [name, value] of Object.entries({ folder: 'ھۆججەتلەر', count: '3', city: 'قەشقەر', temperature: '-5' })) node(`input:${name}`, { value });
  for (const { id } of messageExamples) { node(`output:${id}`); node(`note:${id}`); }
  const root = {
    querySelector(selector) { const m = selector.match(/data-message-(input|output|note)="([^"]+)"/); return nodes.get(`${m[1]}:${m[2]}`); },
    addEventListener(type, fn, { signal }) { listeners.set(type, fn); signal.addEventListener('abort', () => listeners.delete(type)); },
  };
  const lab = bindMessageLab(root);
  assert.equal(nodes.get('output:saved').textContent, 'ھۆججەتلەرگە ساقلاندى');
  nodes.get('input:folder').value = 'ئارخىپلار'; listeners.get('input')();
  assert.equal(nodes.get('output:saved').textContent, 'ئارخىپلارغا ساقلاندى');
  nodes.get('input:folder').value = ''; listeners.get('input')();
  assert.equal(nodes.get('output:saved').hidden, true);
  assert.ok(nodes.get('note:saved').classList.values.has('message-lab-error'));
  lab.destroy();
  assert.equal(listeners.size, 0);
});

test('vendored intl and grammar match the hashes recorded in docs/vendor/README.md', async () => {
  const readme = await readFile(new URL('../docs/vendor/README.md', import.meta.url), 'utf8');
  const rows = [...readme.matchAll(/\| `((?:intl|grammar)\/[\w.-]+)` \| `([0-9a-f]{64})` \|/g)];
  assert.equal(rows.length, 11);
  for (const [, file, hash] of rows) {
    const content = await readFile(new URL(`../docs/vendor/${file}`, import.meta.url));
    assert.equal(createHash('sha256').update(content).digest('hex'), hash, file);
  }
  for (const file of ['inflect-value.js', 'message.js']) {
    const first = (await readFile(new URL(`../docs/vendor/intl/${file}`, import.meta.url), 'utf8')).split('\n')[0];
    assert.match(first, /from '\.\.\/grammar\/index\.js';$/, file);
  }
});
