let availableOffline = location.protocol === 'file:';
function showConnection() {
  const notice = $('connection');
  notice.textContent = availableOffline ? t('本机处理 · 离线可用','On device · Offline ready') :
    t('本机处理 · 不上传','On device · No uploads');
  notice.classList.toggle('available',availableOffline);
}
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'});
      const ready = await navigator.serviceWorker.ready;
      availableOffline = ready.scope === reg.scope && !!ready.active;
      showConnection();
    } catch {
      // Private windows or storage limits can prevent caching. The page still works online.
      availableOffline = false;
      showConnection();
    }
  });
}
