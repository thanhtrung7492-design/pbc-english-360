(() => {
  'use strict';
  const pref = 'pbc_vietnamese_support';
  let on = true;
  try { on = sessionStorage.getItem(pref) !== 'off'; } catch {}
  document.documentElement.dataset.vi = on ? 'on' : 'off';
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  })[c]);
  function lineMarkup(value, dialogue=false) {
    const source=String(value??"");
    if(!source.includes("?") && !(dialogue || /:\s*["“]/u.test(source)) )return escape(source);
    const exchange=(dialogue || source.includes("?") || /:\s*["“]/u.test(source)) && /\s—\s/u.test(source);
    const speakers=exchange?source.split(/\s+—\s+/u):[source];
    const lines=[];
    speakers.forEach((speaker,i)=>{
      const sentences=speaker.replace(/([.!?][”"’']?)\s+(?=[A-ZÀ-ỸĐ“"])/gu,"$1\n").split("\n");
      let turn=null;
      for(const sentence of sentences){
        const question=sentence.includes("?");
        if(!turn || question || turn.question){
          turn={question,text:(!turn && i>0?"— ":"")+sentence};
          lines.push(turn);
        } else turn.text+=" "+sentence;
      }
    });
    return lines.map(line=>{
      const ink=line.question?'<span class="learning-question">'+escape(line.text)+'</span>':escape(line.text);
      return lines.length>1?'<span class="reading-turn">'+ink+'</span>':ink;
    }).join("");
  }
  function html(en, vi, dialogue=false) {
    return '<span class="bi'+(dialogue?' dialogue-exchange':'')+'"><span class="en-line" lang="en">'+lineMarkup(en,dialogue)+'</span>'+
      (vi?'<span class="vi-line" lang="vi">'+lineMarkup(vi,dialogue)+'</span>':'')+'</span>';
  }
  function text(element,en,vi,dialogue=false){element.innerHTML=html(en,vi,dialogue);}
  function paint() {
    document.documentElement.dataset.vi = on ? 'on' : 'off';
    const button = document.getElementById('vi-toggle');
    if (button) {
      button.textContent = on ? 'VI: On' : 'VI: Off';
      button.setAttribute('aria-pressed', String(on));
    }
  }
  function toggle() {
    on = !on; paint();
    try { sessionStorage.setItem(pref, on ? 'on' : 'off'); } catch {}
  }
  function init() {
    paint();
    document.getElementById('vi-toggle')?.addEventListener('click', toggle);
    document.addEventListener('keydown', e => {
      if (e.key.toLowerCase() !== 'v' || e.repeat || e.altKey || e.metaKey || e.ctrlKey ||
          e.target.isContentEditable || e.target.closest?.('input:not([type=range]),textarea,select')) return;
      e.preventDefault(); toggle();
    });
    const qr = document.getElementById('qr-dialog');
    if (!qr) return;
    const put = (selector, en) => {
      const el = qr.querySelector(selector);
      if (el) text(el, en, el.textContent);
    };
    put('#qr-title', 'Share a lesson'); put('.qr-details > p:not(.qr-status)', 'Scan with your phone camera.');
    put('.qr-copy', 'Copy link');
    ['Portal', 'Grade 7 · Unit 5', 'Grade 9 · Unit 5'].forEach((en, i) => put('#qr-tab-' + i, en));
    // The existing QR controller renders a fresh title and status on each selection.
    function translateNode(el, labels) {
      const translate = () => {
        if (el.querySelector('.bi')) return;
        const vi = el.textContent;
        if (labels[vi]) text(el, labels[vi], vi);
      };
      new MutationObserver(translate).observe(el, { childList: true });
      translate();
    }
    translateNode(qr.querySelector('.qr-details h3'), {'Cổng Học Liệu 360°':'Learning Portal'});
    translateNode(qr.querySelector('.qr-status'), {'Đã sao chép link.':'Link copied.',
      'Link đã được chọn. Dùng lệnh Sao chép của thiết bị.':'Link selected. Use Copy on your device.'});
  }
  window.EnglishUI = Object.freeze({html, text, escape});
  document.addEventListener('DOMContentLoaded', init, {once:true});
})();
