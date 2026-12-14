(() => {
  'use strict';
  const triggers = [...document.querySelectorAll('[data-open-qr]')];
  if (!triggers.length) return;
  let trigger = triggers[0];
  const assetRoot = new URL('../qr_share/', document.currentScript.src);
  const urls = [
  "https://thanhtrung7492-design.github.io/pbc-english-360/",
  "https://thanhtrung7492-design.github.io/pbc-english-360/courtyard_360/unit5_grade7_food_and_drink_360/index.html",
  "https://thanhtrung7492-design.github.io/pbc-english-360/courtyard_360/unit5_grade9_our_experiences_360/index.html"
];
  const pages = [
    {tab: 'Cổng chính', title: 'Cổng Học Liệu 360°', file: 'QR_01_Cong_Hoc_Lieu_360.svg'},
    {tab: 'Khối 7 · Unit 5', title: 'Food and Drink', file: 'QR_02_Khoi7_Unit5_Food_and_Drink_360.svg'},
    {tab: 'Khối 9 · Unit 5', title: 'Our Experiences', file: 'QR_03_Khoi9_Unit5_Our_Experiences_360.svg'}
  ];

  const dialog = document.createElement('dialog');
  dialog.id = 'qr-dialog';
  dialog.setAttribute('aria-labelledby', 'qr-title');
  dialog.innerHTML =
    '<header class="qr-heading"><h2 id="qr-title">QR Code · Mã QR</h2>' +
    '<button type="button" class="qr-close" aria-label="Đóng mã QR" title="Đóng (Esc)">×</button></header>' +
    '<div class="qr-tabs" role="tablist" aria-label="Chọn học liệu"></div>' +
    '<div id="qr-panel" role="tabpanel"><div class="qr-symbol"><img alt=""><a class="portal-direct" dir="ltr" href="https://thanhtrung7492-design.github.io/pbc-english-360/" target="_blank" rel="noopener noreferrer">https://thanhtrung7492-design.github.io/pbc-english-360/</a></div>' +
    '<div class="qr-details"><h3></h3>' +
    '<a class="qr-link" target="_blank" rel="noopener noreferrer" dir="ltr"></a>' +
    '<button type="button" class="qr-copy">Sao chép link</button>' +
    '<p class="qr-status" role="status" aria-live="polite"></p></div></div>';
  document.body.append(dialog);
  const panel = dialog.querySelector('#qr-panel');
  const tablist = dialog.querySelector('.qr-tabs');
  const picture = dialog.querySelector('img');
  const link = dialog.querySelector('.qr-link');
  const openLocal = document.createElement('a');
  openLocal.textContent='Mở học liệu trên máy này';openLocal.className='qr-local';
  link.after(openLocal);
  const status = dialog.querySelector('.qr-status');
  const title = dialog.querySelector('.qr-details h3');
  let active = 0;
  let revision = 0;

  const tabs = pages.map((page, index) => {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.id = 'qr-tab-' + index;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', panel.id);
    tab.textContent = page.tab;
    tab.addEventListener('click', () => select(index));
    tablist.append(tab);
    return tab;
  });

  function select(index) {
    active = index;
    revision++;
    const page = pages[index];
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
    });
    panel.setAttribute('aria-labelledby', tabs[index].id);
    title.textContent = page.title;
    link.textContent = urls[index];
    const localPages = ['portal_index.html', 'courtyard_360/unit5_grade7_food_and_drink_360/index.html', 'courtyard_360/unit5_grade9_our_experiences_360/index.html'];
    openLocal.href=new URL('../' + localPages[index], assetRoot).href;
    link.href=urls[index];
    link.hidden=index===0;
    picture.alt = 'Mã QR mở ' + page.title;
    picture.src = new URL(page.file, assetRoot).href;
    status.textContent = '';
  }

  tablist.addEventListener('keydown', event => {
    const last = tabs.length - 1;
    const target = {ArrowRight: (active + 1) % tabs.length, ArrowLeft: (active + last) % tabs.length, Home: 0, End: last}[event.key];
    if (target === undefined) return;
    event.preventDefault();
    event.stopPropagation();
    select(target);
    tabs[target].focus();
  });

  function copySelectedText() {
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(active===0?dialog.querySelector('.portal-direct'):link);
    selection.removeAllRanges();
    selection.addRange(range);
    let copied = false;
    try { copied = document.execCommand('copy'); } catch (_) { /* Use the selected link for manual copying. */ }
    if (copied) selection.removeAllRanges();
    return copied;
  }
  dialog.querySelector('.qr-copy').addEventListener('click', async () => {
    const version = revision;
    let copied = false;
    try {
      await navigator.clipboard.writeText(urls[active]);
      copied = true;
    } catch (_) {
      if (version !== revision || !dialog.open) return;
      copied = copySelectedText();
    }
    if (version === revision && dialog.open) {
      status.textContent = copied ? 'Đã sao chép link.' : 'Link đã được chọn. Dùng lệnh Sao chép của thiết bị.';
    }
  });
  triggers.forEach(button => button.addEventListener('click', () => {
    trigger = button;
    select(Number(trigger.dataset.openQr));
    dialog.showModal();
    tabs[active].focus({preventScroll: true});
  }));
  dialog.querySelector('.qr-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX >= bounds.right || event.clientY < bounds.top || event.clientY >= bounds.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => {
    revision++;
    trigger.focus({preventScroll: true});
  });
})();
