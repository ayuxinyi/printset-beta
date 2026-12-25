const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const code = fs.readFileSync(path.join(__dirname, '../sw.js'), 'utf8');
const scope = 'https://example.org/printset/';
async function boot() {
  const events = {}, removed = [], loaded = [];
  const fake = {
    self: { registration: { scope }, addEventListener: (k, v) => { events[k] = v; },
      skipWaiting: async () => {}, clients: {claim: async () => {}} },
    Request, URL,
    caches: {
      keys: async () => ['unrelated-app', 'printset-shell:https://example.org/elsewhere/:1', 'printset-shell:'+scope+':old'],
      delete: async k => removed.push(k),
      open: async () => ({ addAll: async list => loaded.push(...list.map(x => x.url)), match: async key => loaded.includes(key) && key })
    },
    fetch: () => { throw Error('Offline'); }
  };
  vm.runInNewContext(code, fake);
  for (const name of ['install', 'activate']) {
    let done;
    events[name]({ waitUntil: p => { done = p; } });
    await done;
  }
  const intercept = (url, opts) => {
    let result;
    events.fetch({request: new Request(new URL(url, scope), opts), respondWith: v => { result = v; }});
    return result;
  };
  return {removed, loaded, intercept};
}
test('upgrading does not touch other sites or installations', async () => {
  const { removed } = await boot();
  assert.deepEqual(removed, ['printset-shell:'+scope+':old']);
});
test('only explicit assets can be intercepted', async () => {
  const { intercept } = await boot();
  for (const url of ['../', 'https://example.com/', 'pics/test.jpg', 'secret.txt', 'privacy.html.bak', 'blob:https://example.org/id']) {
    assert.equal(intercept(url), undefined);
  }
  assert.equal(intercept('', {method: 'POST'}), undefined);
  assert.equal(intercept('', {headers: {range: 'bytes=10-20'}}), undefined);
});
test('root, index alias and privacy work offline with a language query', async () => {
  const { intercept, loaded } = await boot();
  assert.equal(await intercept('index.html?lang=zh'), scope);
  assert.equal(await intercept('?lang=en'), scope);
  assert.equal(await intercept('privacy.html'), scope+'privacy.html');
  assert.equal(loaded.every(x => x.startsWith(scope)), true);
});
