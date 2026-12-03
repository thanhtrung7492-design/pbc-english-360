(function(){
  'use strict';
  const data=window.__SCENARIO__, $=id=>document.getElementById(id);
  const icon=id=>'<svg class="icon" aria-hidden="true"><use href="#i-'+id+'"/></svg>';
  const state={index:0,done:[false,false,false],q:0,answers:[null,null],branch:false,order:null,checks:data.role.checks.map(()=>false)};
  const body=$('activityBody'),stops=$('stops'),activity=$('activity');
  let disposeVideo=null, stopTimer=null;
  const stopIndex=id=>data.stops.findIndex(stop=>stop.id===id);
  const wall=stopIndex(data.wallId), videoStop=stopIndex(data.videoId), desk=stopIndex(data.roleId);
  const optionalChecks=(data.role.extra||[]).map(()=>false);
  function button(text,cls,click){const b=document.createElement('button');b.className=cls;b.textContent=text;b.onclick=click;return b}
  function progress(){
    $('progValue').textContent=state.done.filter(Boolean).length+'/3';
    Array.from($('bars').children).forEach((el,i)=>el.classList.toggle('done',state.done[i]));
    Array.from(stops.children).forEach((el,i)=>{
      el.classList.toggle('on',state.index===i);
      if(i===state.index)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current');
      el.querySelector('.stopNum').textContent='TRẠM 0'+(i+1)+(state.done[i]?' · XONG':'');
      el.lastElementChild.innerHTML='<use href="#i-'+(state.done[i]?'check':'right')+'"/>';
    });
  }
  data.stops.forEach((s,i)=>{
    const b=document.createElement('button');b.className='stop';
    b.innerHTML='<span class="stopIcon tone'+i+'">'+icon(s.icon)+'</span><span class="stopText"><span class="stopNum"></span><strong lang="en">'+s.name+'</strong></span>'+icon('right');
    b.onclick=()=>open(i,true);stops.append(b);
  });
  function feedback(box,lines,ok){
    box.className='response feedback'+(ok?'':' retry');box.replaceChildren();
    const title=document.createElement('b');title.textContent=ok?'Chính xác!':'Thử chọn lại nhé.';box.append(title);
    ['Ngữ nghĩa','Ngữ pháp','Ngữ cảnh'].forEach((name,i)=>{
      const p=document.createElement('p'),b=document.createElement('b');b.textContent=name+' · ';p.append(b,lines[i]);box.append(p);
    });
  }
  function addPriceBoard(parent, interactive) {
    const board=document.createElement('section');board.className='resource';
    board.innerHTML='<span class="eyebrow">THỰC ĐƠN HỘI CHỢ</span><h3>Ngân sách 50.000đ</h3><div class="priceGrid"></div>';
    const money=v=>new Intl.NumberFormat('vi-VN').format(v)+'đ';
    const grid=board.querySelector('.priceGrid');
    [['Món ăn',data.prices.slice(0,4)],['Đồ uống',data.prices.slice(4)]].forEach(([title,items])=>{
      const group=document.createElement('div'),h=document.createElement('h4');h.textContent=title;group.append(h);
      items.forEach(([name,price,available])=>{
        const row=document.createElement('div');row.className='priceRow';
        const label=document.createElement('span');label.lang='en';label.textContent=name;
        const amount=document.createElement('b');amount.textContent=money(price);
        if(!available){const tag=document.createElement('small');tag.textContent='Hết món';label.append(' ',tag)}
        row.append(label,amount);group.append(row);
      });grid.append(group);
    });
    if(interactive){
      const selectors=document.createElement('div');selectors.className='orderPick';
      const total=document.createElement('output');total.setAttribute('aria-live','polite');
      function choose(label,items){
        const wrap=document.createElement('label'),select=document.createElement('select');
        wrap.append(label,select);selectors.append(wrap);
        for(const [name,price,available] of items){const o=new Option(name+' · '+money(price),price);o.disabled=!available;select.add(o)}
        select.selectedIndex=items.findIndex(item=>item[2]);return select;
      }
      const food=choose('Chọn món ăn',data.prices.slice(0,4)),drink=choose('Chọn đồ uống',data.prices.slice(4));
      function sum(){const cost=Number(food.value)+Number(drink.value),change=data.budget-cost;total.textContent='Tổng '+money(cost)+' · '+(change===0?'Vừa đủ ngân sách':change>0?'Còn '+money(change):'Vượt '+money(-change))}
      food.onchange=sum;drink.onchange=sum;sum();board.append(selectors,total);
    }
    parent.prepend(board);
  }
  function addStudyCards(parent){
    const cards=document.createElement('div');cards.className='studyCards';
    data.role.cards.forEach(item=>{const card=document.createElement('article'),h=document.createElement('h4'),p=document.createElement('p'),en=document.createElement('p');
      h.textContent=item.name;p.textContent=item.text;en.lang='en';en.textContent=item.en;card.append(h,p,en);cards.append(card)});
    parent.querySelector('.roleCards').after(cards);
  }
  function addStory(){
    const section=document.createElement('section');section.className='resource';
    const title=document.createElement('h3');title.textContent='Chọn một trải nghiệm để phỏng vấn';
    const grid=document.createElement('div');grid.className='experienceCards';
    data.stories.forEach(story=>{
      const card=document.createElement('article');card.className='story';
      const h=document.createElement('h4');h.lang='en';h.textContent=story.name;card.append(h);
      for(const [label,phrase] of [['Trải nghiệm',story.text],['Present Perfect',story.ever],['Past Simple',story.when]]){
        const p=document.createElement('p'),b=document.createElement('b'),en=document.createElement('span');
        b.textContent=label;en.lang='en';en.textContent=phrase;p.append(b,en);card.append(p);
      }
      grid.append(card);
    });section.append(title,grid);body.prepend(section);
  }

  function menu(){
    const i=state.q,q=data.menu[i];
    body.innerHTML='<div class="lessonGrid"><div><span class="eyebrow">'+data.wallLabel+' · CÂU '+(i+1)+'/'+data.menu.length+'</span><h3 lang="en">'+q.question+'</h3><p class="bodyText">'+data.wallPrompt+'</p><div class="choices"></div><div class="response" role="status"></div><div class="advance"></div></div><aside class="clue"><span class="eyebrow">GỢI Ý NGÔN NGỮ</span><p>'+q.hint+'</p></aside></div>';
    if(data.prices)addPriceBoard(body,true);else addStory();
    const choices=body.querySelector('.choices'),box=body.querySelector('.response'),advance=body.querySelector('.advance');
    function update(){
      const pick=state.answers[i],ok=pick===q.correct;
      Array.from(choices.children).forEach((b,j)=>{b.setAttribute('aria-pressed',String(pick===j));b.classList.toggle('bad',pick===j&&!ok)});
      if(pick===null)return;
      feedback(box,ok?q.good:q.retry,ok);advance.replaceChildren();
      if(ok)advance.append(button(i===0?'Câu tiếp theo →':data.wallNext+' →','action',()=>{if(i===0){state.q++;menu();body.querySelector('.choice').focus()}else open(data.grade===7?videoStop:desk,true)}));
    }
    q.answers.forEach((ans,j)=>choices.append(button(ans,'choice',()=>{state.answers[i]=j;if(state.answers.every((a,n)=>a===data.menu[n].correct))state.done[wall]=true;progress();update()})));
    update();
    if(i>0)body.querySelector('.clue').append(button('Ôn lại câu 1','secondary',()=>{state.q=0;menu();body.querySelector('.choice').focus()}));
  }
  function drawBranch(focus){
    const section=body.querySelector('.branch');section.hidden=false;
    section.innerHTML='<span class="eyebrow">TÌNH HUỐNG · CHỌN PHẢN HỒI</span><h3 tabindex="-1">'+data.stall.question+'</h3><div class="choices"></div><div class="response" role="status"></div><div class="advance"></div>';
    const choices=section.querySelector('.choices');
    function update(){
      const pick=state.order,ok=pick!==null&&data.stall.choices[pick].ok;
      Array.from(choices.children).forEach((b,i)=>{b.setAttribute('aria-pressed',String(pick===i));b.classList.toggle('bad',pick===i&&!ok)});
      if(pick===null)return;
      feedback(section.querySelector('.response'),data.stall.choices[pick].fb,ok);
      const next=section.querySelector('.advance');next.replaceChildren();
      if(ok)next.append(button(data.roleNext+' →','action',()=>open(data.grade===7?desk:wall,true)));
    }
    data.stall.choices.forEach((choice,i)=>{const b=button(String.fromCharCode(65+i)+' · '+choice.en,'choice',()=>{state.order=i;if(choice.ok)state.done[videoStop]=true;progress();update()});b.lang='en';choices.append(b)});
    update();if(focus){section.querySelector('h3').focus();section.scrollIntoView({block:'nearest'})}
  }
  function stall(){
    body.innerHTML='<div class="videoArea"><p class="bodyText">'+data.videoPrompt+'</p><div class="playerMount"></div></div><section class="branch" hidden></section>';
    if(data.prices)addPriceBoard(body.querySelector('.videoArea'),false);
    disposeVideo=window.LessonVideo(body.querySelector('.playerMount'),data.video,()=>{state.branch=true;drawBranch(true)});
    if(state.branch)drawBranch(false);
  }
  function role(){
    body.innerHTML='<div class="roleBlock"><span class="eyebrow">THỰC HÀNH THEO CẶP HOẶC NHÓM BA · '+data.role.time.toUpperCase()+'</span><h3>'+data.role.heading+'</h3><p>'+data.role.instruction+'</p><div class="roleCards"></div><p lang="en" class="clue">'+data.role.model+'</p><fieldset class="checks"><legend>Phiếu tự đánh giá của tôi</legend></fieldset><button class="action finish">Hoàn tất tự đánh giá</button><p role="status" class="status"></p></div>';
    const cards=body.querySelector('.roleCards'),checks=body.querySelector('.checks'),status=body.querySelector('.status');
    data.role.roles.forEach(r=>{const card=document.createElement('article'),b=document.createElement('b');b.textContent=r.name;card.append(b,r.text);cards.append(card)});
    addStudyCards(body);
    const timer=document.createElement('section');timer.className='lessonTimer';
    checks.before(timer);stopTimer=window.attachLessonTimer(timer,data.grade);
    if(data.prices)addPriceBoard(body.querySelector('.roleBlock'),false);
    if(data.role.extra){
      checks.querySelector('legend').textContent='Bắt buộc · Xin lỗi, khắc phục và 3 thông tin trải nghiệm';
      const extra=document.createElement('fieldset');extra.className='checks extraChecks';
      extra.innerHTML='<legend>Mở rộng · 2 thông tin thêm (tự chọn)</legend>';
      data.role.extra.forEach((item,i)=>{const line=document.createElement('label'),box=document.createElement('input');box.type='checkbox';box.checked=optionalChecks[i];box.onchange=()=>{optionalChecks[i]=box.checked;message()};line.append(box,item);extra.append(line)});
      checks.after(extra);
    }
    function message(){status.textContent=state.done[2]?'Đã tự đánh giá · '+state.checks.filter(Boolean).length+(data.role.extra?'/5 việc bắt buộc, '+optionalChecks.filter(Boolean).length+'/2 thông tin mở rộng. ':'/3 mục đạt. ')+(state.done.every(Boolean)?'Bạn đã hoàn thành cả 3 trạm.':'Bạn có thể quay lại những trạm còn lại.'):'Đánh dấu những việc bạn đã làm được.'}
    data.role.checks.forEach((text,i)=>{const label=document.createElement('label'),c=document.createElement('input');c.type='checkbox';c.checked=state.checks[i];c.onchange=()=>{state.checks[i]=c.checked;
        if(!c.checked&&state.done[desk]){state.done[desk]=false;progress()}
        message()};label.append(c,text);checks.append(label)});
    body.querySelector('.finish').onclick=()=>{
      const missing=state.checks.filter(value=>!value).length;
      if(missing){
        status.textContent='Bạn còn '+missing+' việc bắt buộc. Hãy thực hành bổ sung rồi tự đánh giá lại.';
        checks.querySelector('input:not(:checked)').focus();return;
      }
      state.done[desk]=true;progress();message();
    };message();
  }
  function open(index,focus){
    if(stopTimer){stopTimer();stopTimer=null}
    if(disposeVideo){disposeVideo();disposeVideo=null}
    state.index=index;const s=data.stops[index];
    $('activityHead').innerHTML='<span class="activityIcon tone'+index+'">'+icon(s.icon)+'</span><div><span class="eyebrow">HOẠT ĐỘNG · TRẠM 0'+(index+1)+'</span><h2 id="activityTitle" tabindex="-1" lang="en">'+s.name+'</h2></div><span class="actType">'+s.kind+'</span>';
    if(index===wall)menu();else if(index===videoStop)stall();else role();progress();window.Pano.select(index,focus);
    if(focus){window.Pano.collapse();$('activityTitle').focus({preventScroll:true});activity.scrollIntoView({block:'start'})}
  }
  window.CourtyardLesson={open};open(0,false);
  const dialog=$('helpDialog');
  $('help').onclick=()=>{if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','')};
  $('closeHelp').onclick=()=>{if(typeof dialog.close==='function')dialog.close();else dialog.removeAttribute('open');$('help').focus()};
  const projBtn=$('projectorBtn'),muteBtn=$('muteBtn');
  function toggleProjector(){const on=document.body.classList.toggle('projector');if(projBtn)projBtn.setAttribute('aria-pressed',String(on))}
  function toggleMute(){window.__courtyardMuted=!window.__courtyardMuted;if(muteBtn){muteBtn.setAttribute('aria-pressed',String(window.__courtyardMuted));muteBtn.textContent='Âm thanh: '+(window.__courtyardMuted?'Tắt':'Bật')}window.dispatchEvent(new Event('courtyard:mute'))}
  if(projBtn)projBtn.onclick=toggleProjector;
  if(muteBtn)muteBtn.onclick=toggleMute;
  document.addEventListener('keydown',e=>{
    if(e.target&&/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;
    if(e.key==='p'||e.key==='P')toggleProjector();
    else if(e.key==='m'||e.key==='M')toggleMute();
    else if(e.key==='t'||e.key==='T'){const d=body.querySelector('details.transcript');if(d)d.open=!d.open}
    else if(e.key==='1'||e.key==='2'||e.key==='3')open(Number(e.key)-1,true);
  });
})();
