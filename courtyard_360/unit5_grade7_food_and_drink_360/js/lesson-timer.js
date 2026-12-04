(() => {
  'use strict';
  const {html,text}=EnglishUI;
  window.attachLessonTimer=function(host,grade){
    host.innerHTML='<div class="clock-ring"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44"/><circle class="remaining" cx="50" cy="50" r="44" pathLength="100"/></svg><span class="clockFace" role="timer"></span></div><div class="clock-info"><h3 class="phase" aria-live="polite"></h3><div class="clockActions"></div></div>';
    const phase=host.querySelector('.phase'),face=host.querySelector('.clockFace'),ring=host.querySelector('.remaining'),actions=host.querySelector('.clockActions');
    const duration=document.createElement('select');duration.setAttribute('aria-label','Speaking time');
    for(const n of grade===9?[2,3]:[2])duration.add(new Option(n+' min + 30 s',String(n*60)));
    if(grade===9)actions.append(duration);
    const toggle=document.createElement('button'),reset=document.createElement('button');
    toggle.type=reset.type='button';toggle.className='action';reset.className='secondary';text(reset,'Reset','Làm lại');actions.append(toggle,reset);
    let stage='talk',remaining=Number(duration.value)*1000,deadline=0,interval=null;
    function paint(){
      const seconds=Math.ceil(remaining/1000),display=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
      if(face.textContent!==display)face.textContent=display;
      ring.style.strokeDashoffset=String(100-100*remaining/(stage==='talk'?Number(duration.value)*1000:30000));
      if(phase.dataset.stage!==stage){phase.dataset.stage=stage;text(phase,...({talk:['Speaking time','Thực hành nói'],edit:['Revise one sentence','Tự sửa một câu'],done:['Time is up','Đã hết giờ']}[stage]));}
      const mode=interval!==null?'pause':stage==='done'?'done':stage==='talk'&&remaining===Number(duration.value)*1000?'start':'resume';
      if(toggle.dataset.mode!==mode){toggle.dataset.mode=mode;text(toggle,...({start:['Start','Bắt đầu'],pause:['Pause','Tạm dừng'],resume:['Resume','Tiếp tục'],done:['Finished','Đã xong']}[mode]));}
      toggle.disabled=stage==='done';duration.disabled=interval!==null||stage!=='talk'||remaining!==Number(duration.value)*1000;
    }
    function stop(){if(interval!==null)clearInterval(interval);interval=null;}
    function tick(){const now=performance.now();if(stage==='talk'&&now>=deadline){stage='edit';deadline+=30000;}
      remaining=Math.max(0,deadline-now);if(!remaining){stage='done';stop();}paint();}
    function restart(){stop();stage='talk';remaining=Number(duration.value)*1000;paint();}
    toggle.onclick=()=>{if(interval!==null){tick();stop();}else{deadline=performance.now()+remaining;interval=setInterval(tick,100);}paint();};
    reset.onclick=duration.onchange=restart;paint();return stop;
  };
})();
