// Resolve the published root from this file on both the home and tour pages.
(() => {
  const root = new URL('../../', document.currentScript.src);
  function speakingURL(room) {
    const destination = new URL(root.protocol === 'file:'
      ? './studio-offline/index.html' : './studio/', root);
    if (room === 'g7-u5' || room === 'g9-u5') {
      destination.searchParams.set('room', room);
    }
    return destination.href;
  }
  for (const link of document.querySelectorAll('a[data-speaking]')) {
    link.href = speakingURL(link.dataset.speaking);
  }
})();
