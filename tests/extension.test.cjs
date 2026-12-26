const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const extension = file => fs.readFileSync(path.resolve(__dirname, '../extension', file), 'utf8');
const manifest = JSON.parse(extension('manifest.json'));

test('toolbar action opens the packaged workspace without access to the active page', () => {
  const opened = [];
  let click;
  const chrome = {
    action: {onClicked: {addListener(handler) { click = handler; }}},
    runtime: {getURL: file => 'chrome-extension://printset/' + file},
    tabs: {create({url}) { opened.push(url); }}
  };
  assert.equal(manifest.action.default_popup, undefined);
  assert.equal(manifest.permissions, undefined);
  assert.equal(manifest.host_permissions, undefined);
  vm.runInNewContext(extension(manifest.background.service_worker), {chrome});
  assert.equal(opened.length, 0);
  click();
  assert.deepEqual(opened, ['chrome-extension://printset/workbench.html']);
});

test('packaged HTML uses only local code with networking disabled', () => {
  const html = extension('workbench.html');
  const csp = manifest.content_security_policy.extension_pages;
  assert.ok(html.includes(csp));
  assert.match(csp, /connect-src 'none'/);
  assert.match(csp, /script-src 'self'/);
  assert.doesNotMatch(html, /https?:\/\/|<script>/);
  assert.match(html, /<script src="workbench\.js"><\/script>/);
  assert.doesNotMatch(extension('workbench.js'), /\b(?:fetch|eval|new Function)\s*\(|serviceWorker\.register/);
  assert.equal(manifest.version, fs.readFileSync(path.resolve(__dirname, '../VERSION'), 'utf8').trim());
});
