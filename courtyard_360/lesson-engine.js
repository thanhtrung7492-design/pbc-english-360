(() => {
  'use strict';
  const {html, text}=EnglishUI;
  const {button,money}=StationActivities;
  const $=id=>document.getElementById(id);
  const icon=name=>'<svg class="icon" aria-hidden="true"><use href="#i-'+name+'"/></svg>';
  function start(data) {
    const copy=StationCopy[data.grade], grade7=data.grade===7;
    const lesson=$('activityBody'),nav=$('stops');
    const wall=data.stops.findIndex(s=>s.id===data.wallId),video=data.stops.findIndex(s=>s.id===data.videoId),role=data.stops.findIndex(s=>s.id===data.roleId);
    const state={index:0,done:[false,false,false],q:0,answers:data.menu.map(()=>null),order:null,branch:false,
      checks:data.role.checks.map(()=>false),extra:(data.role.extra||[]).map(()=>false)};
    let release=()=>{};
    window.__courtyardMuted = !SchoolRoom.initialSound(true);
    SchoolRoom.setSound(!window.__courtyardMuted, false);
    function progress(){
      $('progValue').textContent=state.done.filter(Boolean).length+'/3';

      [...nav.children].forEach((b,i)=>{
        b.classList.toggle('on',i===state.index);b.classList.toggle('done',state.done[i]);
        if(i===state.index)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');
        b.textContent=String(i+1).padStart(2,'0')+(state.done[i]?' ✓':'');
        b.setAttribute('aria-label','Station '+(i+1)+' · '+data.stops[i].name+' · '+copy.names[i]+(state.done[i]?' · Complete':''));
        b.title=data.stops[i].name+' · '+copy.names[i];
      });
      window.Pano.setCompleted(state.done);
    }
    data.stops.forEach((s,i)=>{
      const b=document.createElement('button');b.className='stop';b.type='button';
      b.setAttribute('aria-controls','activity');b.setAttribute('aria-haspopup','dialog');
      b.onclick=()=>open(i,true);nav.append(b);
    });
    function feedback(box,en,vi,ok){
      box.className='response feedback'+(ok?'':' retry');
      box.innerHTML='<h4>'+html(ok?'That’s right.':'Try again.',ok?'Chính xác!':'Thử lại nhé.')+'</h4>';
      ['Meaning','Grammar','In the situation'].forEach((label,i)=>{
        const p=document.createElement('p');if(i===1)p.className='learning-grammar';text(p,label+' · '+en[i],['Ngữ nghĩa','Ngữ pháp','Ngữ cảnh'][i]+' · '+vi[i]);box.append(p);
      });
    }
    function budget(parent) {
      const board=document.createElement('section');board.className='order-budget';
      const title=document.createElement('h4');text(title,'Order a meal for up to 50,000 dong','Chọn món với tối đa 50.000 đồng');board.append(title);
      function select(en,vi,items){
        const label=document.createElement('label');label.innerHTML=html(en,vi);const control=document.createElement('select');
        for(const [name,price,available] of items){const opt=new Option(name+' · '+money(price),String(price));opt.disabled=!available;control.add(opt);}
        control.selectedIndex=items.findIndex(item=>item[2]);label.append(control);board.append(label);return control;
      }
      const food=select('Dish','Món ăn',data.prices.slice(0,4)),drink=select('Drink','Đồ uống',data.prices.slice(4));
      const total=document.createElement('output');total.setAttribute('aria-live','polite');board.append(total);
      function sum(){const cost=Number(food.value)+Number(drink.value),left=data.budget-cost;
        text(total,'Total '+money(cost)+' · '+(left===0?'On budget':money(Math.abs(left))+(left>0?' left':' over budget')),
          'Tổng '+money(cost)+' · '+(left===0?'Vừa đủ':(left>0?'Còn ':'Vượt ')+money(Math.abs(left))));}
      food.onchange=drink.onchange=sum;sum();parent.append(board);
    }
    function lessonNotes(){
      // The drawer keeps the examples selectable and legible at any zoom level.
      const section=document.createElement('details');section.className='unit-notes';
      const title=document.createElement('summary');
      text(title,grade7?'Quantities and prices':'Experiences and apologies',grade7?'Hỏi lượng, số lượng và giá tiền':'Kể trải nghiệm, xin lỗi và đáp lời');
      const list=document.createElement('ol');
      UnitBoards.info(data.grade).notes.forEach(([en,vi],i)=>{
        const item=document.createElement('li');
        if((grade7?[0,2,5]:[0,3]).includes(i))item.className='form';
        text(item,en,vi);list.append(item);
      });
      section.append(title,list);lesson.prepend(section);
    }
    function menu(){
      lesson.replaceChildren();
      if(grade7)StationActivities.menu(lesson,data,copy,state);else StationActivities.memories(lesson,data,copy,state);
      lessonNotes();
      const index=state.q,q=data.menu[index];
      const section=document.createElement('div');section.className='lessonGrid';lesson.append(section);
      section.innerHTML='<div><span class="eyebrow">Question '+(index+1)+' / '+data.menu.length+'</span><h3 class="question-prompt">'+html(q.question,copy.questionVi[index])+'</h3><p class="bodyText">'+html(copy.wallPrompt,data.wallPrompt)+'</p><div class="choices"></div><div class="response" role="status"></div><div class="advance"></div></div><aside class="clue"><h4>'+html('Language tip','Gợi ý ngôn ngữ')+'</h4><p>'+html(copy.hint[index],q.hint)+'</p></aside>';
      const choices=section.querySelector('.choices'),advance=section.querySelector('.advance');
      function update(){
        const pick=state.answers[index],ok=pick===q.correct;
        [...choices.children].forEach((b,i)=>{b.setAttribute('aria-pressed',String(i===pick));b.classList.toggle('bad',i===pick&&!ok);});
        if(pick===null)return;
        feedback(section.querySelector('.response'),(ok?copy.good:copy.retry)[index],ok?q.good:q.retry,ok);advance.replaceChildren();
        if(ok)button(advance,index===0?'Next question →':copy.wallNext+' →',index===0?'Câu tiếp theo':data.wallNext,()=>{
          if(index===0){state.q++;menu();lesson.querySelector('.choice').focus();}else open(grade7?video:role,true);
        },'action');
      }
      q.answers.forEach((ans,i)=>button(choices,ans,'',()=>{
        state.answers[index]=i;state.done[wall]=state.answers.every((v,k)=>v===data.menu[k].correct);progress();update();
      },'choice'));
      update();
      if(index>0)button(section.querySelector('.clue'),'Review question 1','Ôn lại câu 1',()=>{state.q=0;menu();lesson.querySelector('.choice').focus();},'secondary');
      if(grade7)budget(lesson);
    }
    function branch(focus){
      const section=lesson.querySelector('.branch');section.hidden=false;
      section.innerHTML='<span class="eyebrow">'+html('Your reply','Chọn lời đáp')+'</span><h3 tabindex="-1" class="question-prompt">'+html(copy.question,data.stall.question)+'</h3><div class="choices"></div><div class="response" role="status"></div><div class="advance"></div>';
      const choices=section.querySelector('.choices');
      function update(){
        const j=state.order;if(j===null)return;
        const choice=data.stall.choices[j];
        [...choices.children].forEach((b,i)=>{b.setAttribute('aria-pressed',String(i===j));b.classList.toggle('bad',i===j&&!choice.ok);});
        feedback(section.querySelector('.response'),copy.branchFeedback[j],choice.fb,choice.ok);
        const next=section.querySelector('.advance');next.replaceChildren();
        if(choice.ok)button(next,copy.roleNext+' →',data.roleNext,()=>open(grade7?role:wall,true),'action');
      }
      data.stall.choices.forEach((c,i)=>button(choices,String.fromCharCode(65+i)+' · '+c.en,copy.choicesVi[i],()=>{
        state.order=i;state.done[video]=c.ok;progress();update();
      },'choice'));
      update();if(focus){section.querySelector('h3').focus();section.scrollIntoView({block:'nearest'});}
    }
    function listening(){
      lesson.replaceChildren();
      if(!grade7)StationActivities.apology(lesson,state);
      const area=document.createElement('div');area.className='videoArea';
      area.innerHTML='<p class="bodyText">'+html(copy.videoPrompt,data.videoPrompt)+'</p><div class="playerMount"></div>';
      const response=document.createElement('section');response.className='branch';response.hidden=true;lesson.append(area,response);
      release=LessonVideo(area.querySelector('.playerMount'),data.video,()=>{state.branch=true;branch(true);});
      if(state.branch)branch(false);
      if(grade7)budget(area);
    }
    function rolePlay(){
      lesson.replaceChildren();const block=document.createElement('div');block.className='roleBlock';lesson.append(block);
      block.innerHTML='<h3>'+html(copy.roleHeading,data.role.heading)+'</h3><p>'+html(copy.roleInstruction,data.role.instruction)+'</p>';
      if (!grade7) {
        const reminder = document.createElement('aside'); reminder.className = 'trio-reminder';
        text(reminder, 'Classes 9/4 and 9/6 · In a group of three, C starts as the observer. Note two strengths and one sentence to improve. Then rotate roles.',
          'Lớp 9/4 và 9/6 · Khi làm việc nhóm ba, C quan sát ở lượt đầu. Ghi hai điểm làm tốt và một câu cần sửa, sau đó đổi vai.');
        block.append(reminder);
      }
      StationActivities.roles(block,data,copy,state);
      const model=document.createElement('p');model.className='clue model-line';text(model,data.role.model,copy.modelVi,true);block.append(model);
      const cards=document.createElement('div');cards.className='studyCards';
      data.role.cards.forEach((item,i)=>{const card=document.createElement('article');card.innerHTML='<h4>'+html(copy.cardNames[i],item.name.split(' · ')[0])+'</h4><p>'+html(copy.cardTasks[i],item.text)+'</p><p class="model-line">'+html(item.en,copy.cardsVi[i],true)+'</p>';cards.append(card);});
      block.append(cards);
      const timer=document.createElement('section');timer.className='lessonTimer';block.append(timer);release=attachLessonTimer(timer,data.grade);
      if(grade7)budget(block);
      const notice=document.createElement('p');notice.className='status';notice.setAttribute('role','status');
      function message(){
        if(!state.done[role]){text(notice,'Tick the things you did.','Đánh dấu những việc bạn đã làm được.');return;}
        const count=state.checks.filter(Boolean).length+'/'+state.checks.length;
        const extra=grade7?'':' · '+state.extra.filter(Boolean).length+'/2';
        text(notice,'Self-check '+count+extra+(state.done.every(Boolean)?' · All three stations complete.':' · Revisit the other stations.'),'Tự đánh giá '+count+extra+(state.done.every(Boolean)?' · Bạn đã hoàn thành cả ba trạm.':' · Bạn có thể quay lại các trạm khác.'));
      }
      function field(en,vi,labels,old,checks,optional){
        const set=document.createElement('fieldset');set.className='checks'+(optional?' extraChecks':'');
        const legend=document.createElement('legend');text(legend,en,vi);set.append(legend);
        labels.forEach((label,i)=>{const row=document.createElement('label'),c=document.createElement('input');c.type='checkbox';c.checked=checks[i];c.onchange=()=>{
          checks[i]=c.checked;if(!optional&&!c.checked){state.done[role]=false;progress();}message();
        };row.append(c);row.insertAdjacentHTML('beforeend',html(label,old[i]));set.append(row);});block.append(set);return set;
      }
      const required=field('My self-check','Phiếu tự đánh giá',copy.checks,data.role.checks,state.checks,false);
      if(!grade7)field('Optional details','Hai thông tin mở rộng',copy.extra,data.role.extra,state.extra,true);
      button(block,'Finish self-check','Hoàn tất tự đánh giá',()=>{
        if(state.checks.includes(false)){text(notice,grade7?'Complete all three tasks first.':'Complete all five core tasks first.',grade7?'Hãy hoàn thành đủ ba việc trước.':'Hãy hoàn thành đủ năm việc bắt buộc trước.');required.querySelector('input:not(:checked)').focus();return;}
        state.done[role]=true;progress();message();
      },'action finish');block.append(notice);message();
    }
    const drawer=$('activity');
    let returnTo=null,closing=null;
    function closeStation(){
      if(!drawer.open || closing)return;
      const finish=()=>{closing=null;drawer.close();};
      if(SchoolRoom.reduced)finish();
      else closing=gsap.to(drawer,{y:14,opacity:0,duration:.19,ease:'power2.in',onComplete:finish});
    }
    $('close-activity').onclick=closeStation;
    drawer.addEventListener('cancel',event=>{event.preventDefault();closeStation();});
    drawer.addEventListener('click',event=>{
      if(event.target!==drawer)return;
      const r=drawer.getBoundingClientRect();
      if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)closeStation();
    });
    drawer.addEventListener('close',()=>{
      release();release=()=>{};gsap.set(drawer,{clearProps:'transform,opacity'});
      const b=returnTo?.isConnected && !returnTo.hidden ? returnTo : nav.children[state.index];
      b?.focus({preventScroll:true});
      returnTo=null;
    });
    function open(i,focus){
      if(focus&&!drawer.open)returnTo=document.activeElement;
      if(closing){closing.kill();closing=null;gsap.set(drawer,{clearProps:'transform,opacity'});}
      release();release=()=>{};state.index=i;const s=data.stops[i];
      if (focus) { SchoolRoom.visit(data.grade, i); SchoolRoom.cue('bell', (i - 1) * .23); }
      $('activityHead').innerHTML='<span class="activityIcon tone'+i+'">'+icon(s.icon)+'</span><div><span class="eyebrow">Station 0'+(i+1)+'</span><h2 id="activityTitle" tabindex="-1">'+html(s.name,copy.names[i],false,true)+'</h2></div><span class="actType">'+html(copy.kinds[i],s.kind)+'</span>';
      lesson.classList.remove('station-enter');void lesson.offsetWidth;lesson.classList.add('station-enter');
      if(i===wall)menu();else if(i===video)listening();else rolePlay();
      progress();Pano.select(i,focus);
      if(focus){
        if(!drawer.open){
          drawer.showModal();
          if(!SchoolRoom.reduced)gsap.fromTo(drawer,{y:28,opacity:.32},{y:0,opacity:1,duration:.42,ease:'back.out(1.05)',clearProps:'transform,opacity'});
        }
        drawer.scrollTop=0;$('activityTitle').focus({preventScroll:true});
      }
    }
    window.CourtyardLesson={open};progress();
    const dialog=$('helpDialog'),proj=$('projectorBtn'),mute=$('muteBtn');
    $('help').onclick=()=>dialog.showModal();$('closeHelp').onclick=()=>dialog.close();
    proj.onclick=()=>{const v=document.body.classList.toggle('projector');proj.setAttribute('aria-pressed',String(v));};
    function paintMute() {
      mute.setAttribute('aria-pressed',String(window.__courtyardMuted));
      text(mute,window.__courtyardMuted?'Audio: Off (M)':'Audio: On (M)',window.__courtyardMuted?'Đã tắt âm thanh':'Âm thanh bật');
    }
    paintMute();
    mute.onclick=()=>{
      window.__courtyardMuted=!window.__courtyardMuted;
      SchoolRoom.setSound(!window.__courtyardMuted); paintMute();
      window.dispatchEvent(new Event('courtyard:mute'));
    };
    document.addEventListener('keydown',e=>{
      if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.target.isContentEditable||e.target.closest?.('input:not([type=range]),textarea,select'))return;
      const k=e.key.toLowerCase();if(k==='p'){e.preventDefault();proj.click();}else if(k==='m'){e.preventDefault();mute.click();}
      else if(k==='t'){const d=lesson.querySelector('details.transcript');if(d)d.open=!d.open;}
      else if(/^[123]$/.test(k)&&!document.querySelector('dialog[open]'))open(Number(k)-1,true);
    },true);
  }
  window.CourtyardStudio=Object.freeze({start});
})();
