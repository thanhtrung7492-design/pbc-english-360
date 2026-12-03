(function(){
  'use strict';
  window.attachLessonTimer=function(host,grade){
    host.innerHTML='<div><span class="eyebrow">ĐỒNG HỒ THỰC HÀNH</span><h3 class="phase" aria-live="polite">Thực hành nói</h3><div class="clockFace" role="timer"></div></div><div class="clockActions"></div>';
    const phase=host.querySelector('.phase'),face=host.querySelector('.clockFace'),actions=host.querySelector('.clockActions');
    const span=document.createElement('select');
    span.setAttribute('aria-label','Thời lượng thực hành');
    for(const n of (grade===9?[2,3]:[2]))span.add(new Option(n+' phút nói + 30 giây tự sửa',String(n*60)));
    if(grade===9)actions.append(span);
    const toggle=document.createElement('button'),reset=document.createElement('button');
    toggle.className='action';reset.className='secondary';reset.textContent='Làm lại';actions.append(toggle,reset);
    let remaining=Number(span.value)*1000,stage='talk',deadline=0,interval=null;
    function paint(){
      const sec=Math.max(0,Math.ceil(remaining/1000));
      face.textContent=String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0');
      const title={talk:'Thực hành nói',edit:'Tự sửa lỗi',done:'Đã hết giờ'}[stage];
      if(phase.textContent!==title)phase.textContent=title;
      toggle.textContent=interval!==null?'Tạm dừng':remaining===Number(span.value)*1000?'Bắt đầu':'Tiếp tục';
      toggle.disabled=stage==='done';span.disabled=interval!==null||stage!=='talk'||remaining!==Number(span.value)*1000;
      if(stage==='done')toggle.textContent='Đã xong';
    }
    function stop(){if(interval!==null)clearInterval(interval);interval=null}
    function tick(){
      const now=Date.now();
      if(stage==='talk'&&now>=deadline){stage='edit';deadline+=30000}
      remaining=Math.max(0,deadline-now);
      if(remaining===0){stage='done';stop()}
      paint();
    }
    function restart(){stop();stage='talk';remaining=Number(span.value)*1000;paint()}
    toggle.onclick=()=>{if(interval!==null){tick();stop()}else{deadline=Date.now()+remaining;interval=setInterval(tick,160)}paint()};
    reset.onclick=span.onchange=restart;paint();
    return stop;
  };
})();
