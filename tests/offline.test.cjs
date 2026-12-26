const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const code = fs.readFileSync(path.join(__dirname, '../sw.js'), 'utf8');
const scope = 'https://example.org/printset/';
async function boot(fetch = () => { throw Error('Offline'); }) {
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
    fetch
  };
  vm.runInNewContext(code, fake);
  for (const name of ['install', 'activate']) {
    let done;
    events[name]({ waitUntil: p => { done = p; } });
    await done;
  }
  const intercept = (url, opts, navigation = false) => {
    let result;
    const request = new Request(new URL(url, scope), opts);
    // Only the browser can construct a navigation Request.
    if (navigation) Object.defineProperty(request, 'mode', {value:'navigate'});
    events.fetch({request, respondWith: v => { result = v; }});
    return result;
  };
  return {removed, loaded, intercept};
}
test('online navigation gets fresh HTML without replacing the approved offline copy',async()=>{
  let network = 'online';
  const {intercept} = await boot(async (request,options)=>{
    assert.equal(options.cache,'no-cache');
    if (network==='offline') throw Error('offline');
    return new Response(request.url,{status:network==='online'?200:503});
  });
  const go = path=>intercept(path,undefined,true);
  const fresh = await go('index.html?lang=zh');
  assert.equal(await fresh.text(),scope+'index.html?lang=zh');
  network='error';
  assert.equal(await go('index.html?lang=en'),scope);
  network='offline';
  assert.equal(await go('?lang=zh'),scope);
  assert.equal(await go('privacy.html'),scope+'privacy.html');
  assert.equal(go('private-photo.jpg'),undefined);
});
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
