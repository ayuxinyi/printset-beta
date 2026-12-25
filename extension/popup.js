const APP_URL = 'https://ayuxinyi.github.io/printset-beta/?lang=zh&source=chrome-extension';
const GUIDE_URL = 'https://github.com/ayuxinyi/printset-beta#中文快速上手';
function open(url) {
  if (globalThis.chrome?.tabs?.create) chrome.tabs.create({url});
  else document.querySelector('#status').textContent = '请从 Chrome 扩展弹窗中打开。';
}
document.querySelector('#open').addEventListener('click', () => open(APP_URL));
document.querySelector('#guide').addEventListener('click', () => open(GUIDE_URL));
