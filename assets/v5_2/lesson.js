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
    const optionSets=data.menu.map(question=>PBCQuiz.fromAnswers(question.answers,question.correct));
    const replyIndex=wall<video?optionSets.length:0;
    optionSets.splice(replyIndex,0,data.stall.choices.map((choice,id)=>({
      id,text:choice.en,correct:choice.ok,translation:copy.choicesVi[id],
      feedback:copy.branchFeedback[id],localizedFeedback:choice.fb
    })));
    const wallQuiz=PBCQuiz.shuffle(optionSets);
    const [replyQuiz]=wallQuiz.splice(replyIndex,1);
    const STORAGE_KEY='edu_v6_tour_progress_v1_g'+data.grade;
    function readSaved(){
      try{
        const raw=localStorage.getItem(STORAGE_KEY);
        return raw?JSON.parse(raw):null;
      }catch{return null;}
    }
    const saved=readSaved();
    const state={
      index:0,
      done:data.stops.map((stop,i)=>Array.isArray(saved?.done) && saved.done[i]===true),
      bonus:Boolean(saved?.bonus)||new URLSearchParams(location.search).get('returned3d')==='1',
      q:0,
      answers:Array.isArray(saved?.answers)&&saved.answers.length===wallQuiz.length?saved.answers:wallQuiz.map(()=>null),
      order:saved?.order??null,
      branch:Boolean(saved?.branch),
      story:typeof saved?.story==='number'?saved.story:undefined,
      turn:typeof saved?.turn==='number'?saved.turn:undefined,
      checks:Array.isArray(saved?.checks)&&saved.checks.length===data.role.checks.length?saved.checks.map(Boolean):data.role.checks.map(()=>false),
      extra:Array.isArray(saved?.extra)&&saved.extra.length===(data.role.extra||[]).length?saved.extra.map(Boolean):(data.role.extra||[]).map(()=>false)
    };
    function saveProgress(){
      try{
        localStorage.setItem(STORAGE_KEY,JSON.stringify({
          done:state.done,bonus:state.bonus,answers:state.answers,order:state.order,branch:state.branch,
          story:state.story,turn:state.turn,checks:state.checks,extra:state.extra
        }));
      }catch{}
    }
    // Completed stations from earlier sessions also count as visited.
    state.done.forEach((done,i)=>{if(done)SchoolRoom.visit(data.grade,i);});
    const drawerProgress=document.querySelector('[data-completed]');
    let release=()=>{};
    window.__courtyardMuted = !SchoolRoom.initialSound();
    function progress(){
      const count=state.done.filter(Boolean).length;
      const total=data.stops.length;
      const pv=$('progValue');
      const label=count+'/'+total;
      if(pv.textContent!==label)pv.textContent=label;
      if(drawerProgress.textContent!==label)drawerProgress.textContent=label;
      pv.dataset.complete=String(count===total);

      [...nav.children].forEach((b,i)=>{
        b.classList.toggle('on',i===state.index);b.classList.toggle('done',state.done[i]);
        if(i===state.index)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');
        b.textContent=String(i+1).padStart(2,'0')+(state.done[i]?' ✓':'');
        b.setAttribute('aria-label','Station '+(i+1)+' · '+data.stops[i].name+' · '+copy.names[i]+(state.done[i]?' · Complete':''));
        b.title=data.stops[i].name+' · '+copy.names[i];
      });
      saveProgress();
      window.Pano.setCompleted(state.done);
    }
    window.addEventListener('edu:v6-bonus',()=>{
      if(!state.bonus){state.bonus=true;progress();}
    });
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
      text(title,grade7?'Quantities and prices':'Experiences and apologies',grade7?'Số lượng và giá cả':'Trải nghiệm và lời xin lỗi');
      const list=document.createElement('ol');
      UnitBoards.info(data.grade).notes.forEach(([en,vi],i)=>{
        const item=document.createElement('li');
        if((grade7?[0,2,5]:[0,3]).includes(i))item.className='form';
        text(item,en,vi);list.append(item);
      });
      section.append(title,list);
      section.addEventListener('toggle',()=>{
        if(section.open&&!state.bonus){state.bonus=true;progress();}
      });
      lesson.prepend(section);
    }
    function menu(){
      release();release=()=>{};
      lesson.replaceChildren();
      if(grade7)release=StationActivities.menu(lesson,data,copy,state);else{StationActivities.memories(lesson,data,copy,state);const g9Release=window.PBCG9Experiences?window.PBCG9Experiences.mount(lesson):null;if(g9Release)release=g9Release;}
      lessonNotes();
      const tourRecordings={"tour7-q1": "How much rice would you like?", "tour7-q2": "How many bottles of water would you like?", "tour9-q1": "Have you ever been to an English club meeting?", "tour9-q2": "Yesterday, I took part in the fashion show."};
      // Keep the activity and its completed examples in place while navigating its real questions.
      const n=wallQuiz.length;
      const section=document.createElement('div');
      section.className='lessonGrid review-quiz';
      lesson.append(section);
      const releaseExhibit=release;
      const model=PBCListening.controller(null,phase=>{
        const b=section.querySelector('.tour-listen');
        if(b)b.classList.toggle('is-playing',phase==='media'||phase==='speech');
      });
      function stopExample(){
        model.stop();

      }
      const pauseHidden=()=>{if(document.hidden)stopExample();};
      const silence=()=>{if(window.__courtyardMuted)stopExample();};
      document.addEventListener('visibilitychange',pauseHidden);
      window.addEventListener('courtyard:mute',silence);
      release=()=>{
        stopExample();releaseExhibit?.();
        document.removeEventListener('visibilitychange',pauseHidden);
        window.removeEventListener('courtyard:mute',silence);
      };
      function ask(index,focus) {
        if(index<0||index>=n)return;
        stopExample();state.q=index;
        const q=data.menu[index],quiz=wallQuiz[index],full=q.question.replace(/_+/,quiz.correct.text);
        const file='tour'+data.grade+'-q'+(index+1);
        section.innerHTML='<div class="quiz-main"><nav class="review-nav" aria-label="Question navigation / Chuyển câu hỏi"><span class="review-label">'+html('Question '+(index+1)+' / '+n,'Câu '+(index+1)+' / '+n)+'</span><div class="review-numbers" role="group" aria-label="Questions"></div></nav><h3 tabindex="-1" class="question-prompt">'+html(q.question,copy.questionVi[index])+'</h3><p class="bodyText">'+html(copy.wallPrompt,data.wallPrompt)+'</p><div class="choices"></div><div class="tour-model" hidden><span lang="en"></span></div><div class="response" role="status"></div><div class="advance review-actions"></div></div><aside class="clue learning-grammar"><h4>'+html('Language tip','Gợi ý ngôn ngữ')+'</h4><p>'+html(copy.hint[index],q.hint)+'</p></aside>';
        const find=sel=>section.querySelector(sel),choices=find('.choices'),advance=find('.advance'),numbers=find('.review-numbers'),example=find('.tour-model');
        const completedLine=example.querySelector('span');
        completedLine.textContent=full;
        completedLine.classList.toggle('learning-question',full.includes('?'));
        button(example,'Listen to the model','Nghe câu mẫu Anh–Anh',()=>{

          if(tourRecordings[file]===full)model.play([full],[],file);
        },'tour-listen');
        wallQuiz.forEach((_,i)=>{
          const b=document.createElement('button');b.className='review-index';b.type='button';b.textContent=i+1;
          b.dataset.index=i;b.setAttribute('aria-label','Question '+(i+1)+' / Câu '+(i+1));
          if(i===index)b.setAttribute('aria-current','step');
          b.onclick=()=>ask(i,true);numbers.append(b);
        });
        function update(){
          const pick=state.answers[index],ok=pick===quiz.correct.id;
          [...numbers.children].forEach((b,i)=>{
            const selected=state.answers[i];
            b.dataset.status=selected===null?'unanswered':selected===wallQuiz[i].correct.id?'correct':'review';
          });
          [...choices.children].forEach((b,i)=>{
            const selected=quiz.options[i].id===pick;
            b.setAttribute('aria-pressed',String(selected));b.classList.toggle('bad',selected&&!ok);
            b.disabled=ok; // a correct choice stays earned during review, retries remain available on a miss
          });
          example.hidden=pick===null;
          if(pick!==null)feedback(find('.response'),(ok?copy.good:copy.retry)[index],ok?q.good:q.retry,ok);
          advance.replaceChildren();
          const previous=button(advance,'← Previous','Câu trước',()=>ask(index-1,true),'secondary review-prev');
          previous.disabled=index===0;
          const last=index===n-1,done=state.done[wall];
          const label=last&&done?copy.wallNext+' →':'Next question →';
          const vi=last&&done?data.wallNext:'Câu tiếp theo →';
          const next=button(advance,label,vi,()=>{
            if(!last){ask(index+1,true);return;}
            if(done){open(grade7?video:role,true);return;}
            const first=state.answers.findIndex((v,k)=>v!==wallQuiz[k].correct.id);
            if(first>=0&&first!==index)ask(first,true);
          },'action review-next');
          next.disabled=last&&!done&&state.answers.every((v,k)=>k===index||v===wallQuiz[k].correct.id);
        }
        quiz.options.forEach(option=>button(choices,option.text,'',()=>{
          if(state.answers[index]===quiz.correct.id)return;
          state.answers[index]=option.id;state.done[wall]=state.answers.every((id,k)=>id===wallQuiz[k].correct.id);
          progress();update();if(grade7 && option.correct)PBCListening.reward(!window.__courtyardMuted);
        },'choice'));
        update();
        if(focus){
          find('h3').focus({preventScroll:true});
          section.scrollIntoView({block:'start',behavior:'instant'});
        }
      }
      ask(state.q,false);
      if(grade7)budget(lesson);
    }
    function branch(focus){
      const section=lesson.querySelector('.branch');section.hidden=false;
      section.innerHTML='<span class="eyebrow">'+html('Choose your reply','Chọn lời đáp')+'</span><h3 tabindex="-1" class="question-prompt">'+html(copy.question,data.stall.question)+'</h3><div class="choices"></div><div class="response" role="status"></div><div class="advance"></div>';
      const choices=section.querySelector('.choices');
      function update(){
        const picked=state.order;if(picked===null)return;
        const option=replyQuiz.options.find(choice=>choice.id===picked);
        [...choices.children].forEach((b,i)=>{
          const selected=replyQuiz.options[i].id===picked;
          b.setAttribute('aria-pressed',String(selected));b.classList.toggle('bad',selected&&!option.correct);
        });
        feedback(section.querySelector('.response'),option.feedback,option.localizedFeedback,option.correct);
        const next=section.querySelector('.advance');next.replaceChildren();
        if(option.correct)button(next,copy.roleNext+' →',data.roleNext,()=>open(grade7?role:wall,true),'action');
      }
      replyQuiz.options.forEach((option,i)=>button(choices,String.fromCharCode(65+i)+' · '+option.text,option.translation,()=>{
        const newlyCorrect=option.correct && state.order!==option.id;
        state.order=option.id;state.done[video]=option.correct;progress();update();
        if(newlyCorrect)PBCListening.reward(!window.__courtyardMuted);
      },'choice'));
      update();if(focus){section.querySelector('h3').focus();section.scrollIntoView({block:'nearest'});}
    }
    function listening(){
      lesson.replaceChildren();
      const area=document.createElement('div');area.className='videoArea';
      area.innerHTML='<p class="bodyText">'+html(copy.videoPrompt,data.videoPrompt)+'</p><div class="playerMount"></div>';
      const response=document.createElement('section');response.className='branch';response.hidden=true;
      const player=LessonVideo(area.querySelector('.playerMount'),data.video,()=>{state.branch=true;branch(true);});
      if(!grade7)StationActivities.apology(lesson,state,player.playLine);
      lesson.append(area,response);
      release=player.dispose;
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
      const releaseFilm = grade7 ? Roleplay52.mount(block) : ()=>{};
      StationActivities.roles(block,data,copy,state);
      const model=document.createElement('p');model.className='clue model-line';text(model,data.role.model,copy.modelVi,true);block.append(model);
      const cards=document.createElement('div');cards.className='studyCards';
      data.role.cards.forEach((item,i)=>{const card=document.createElement('article');card.innerHTML='<h4>'+html(copy.cardNames[i],item.name.split(' · ')[0])+'</h4><p>'+html(copy.cardTasks[i],item.text)+'</p><p class="model-line">'+html(item.en,copy.cardsVi[i],true)+'</p>';cards.append(card);});
      block.append(cards);
      const timer=document.createElement('section');timer.className='lessonTimer';block.append(timer);const releaseTimer=attachLessonTimer(timer,data.grade);release=()=>{releaseFilm();releaseTimer();};
      if(grade7)budget(block);
      const notice=document.createElement('p');notice.className='status';notice.setAttribute('role','status');
      function message(){
        if(!state.done[role]){text(notice,'Tick the things you did.','Đánh dấu những việc bạn đã làm được.');return;}
        const count=state.checks.filter(Boolean).length+'/'+state.checks.length;
        const extra=grade7?'':' · '+state.extra.filter(Boolean).length+'/2';
        text(notice,'Self-check '+count+extra+(state.done.every(Boolean)?' · All stations complete.':' · Revisit the other stations.'),'Tự đánh giá '+count+extra+(state.done.every(Boolean)?' · Bạn đã hoàn thành tất cả các trạm.':' · Bạn có thể quay lại các trạm khác.'));
      }
      function field(en,vi,labels,old,checks,optional){
        const set=document.createElement('fieldset');set.className='checks'+(optional?' extraChecks':'');
        const legend=document.createElement('legend');text(legend,en,vi);set.append(legend);
        labels.forEach((label,i)=>{const row=document.createElement('label'),c=document.createElement('input');c.type='checkbox';c.checked=checks[i];c.onchange=()=>{
          checks[i]=c.checked;if(!optional&&!c.checked){state.done[role]=false;progress();}message();
        };row.append(c);row.insertAdjacentHTML('beforeend',html(label,old[i]));set.append(row);});block.append(set);return set;
      }
      const required=field('My self-check','Phiếu tự đánh giá',copy.checks,data.role.checks,state.checks,false);
      if(!grade7)field('Two optional details','Hai thông tin không bắt buộc',copy.extra,data.role.extra,state.extra,true);
      button(block,'Finish self-check','Hoàn tất tự đánh giá',()=>{
        if(state.checks.includes(false)){text(notice,grade7?'Complete all three tasks first.':'Complete all five core tasks first.',grade7?'Hãy hoàn thành đủ ba việc trước.':'Hãy hoàn thành đủ năm việc bắt buộc trước.');required.querySelector('input:not(:checked)').focus();return;}
        // This station is a self-check. Only a complete submission earns the response.
        const justFinished=!state.done[role];
        state.done[role]=true;progress();message();
        if(justFinished)PBCListening.reward(!window.__courtyardMuted);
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
      PBCListening.stopPraise();
      release();release=()=>{};gsap.set(drawer,{clearProps:'transform,opacity'});
      const b=returnTo?.isConnected && !returnTo.hidden ? returnTo : nav.children[state.index];
      b?.focus({preventScroll:true});
      returnTo=null;
    });
    function open(i,focus,arrived=false){
      if(grade7&&focus&&!arrived&&!drawer.open&&(i===wall||i===video)){
        Pano.visitFood(()=>open(i,focus,true));return;
      }
      if(focus&&!drawer.open)returnTo=document.activeElement;
      if(closing){closing.kill();closing=null;gsap.set(drawer,{clearProps:'transform,opacity'});}
      release();release=()=>{};state.index=i;const s=data.stops[i];
      SchoolRoom.visit(data.grade,i);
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
        const speaker=LessonVoice.cast[data.grade+'-'+i];
        LessonVoice.portrait($('activityHead').querySelector('.activityIcon'),speaker.character);
        window.Pano25D?.greetStation(data.grade,i);
      }
    }
    window.CourtyardLesson={open};
  window.dispatchEvent(new Event('courtyard:lesson-ready'));
  progress();
    const dialog=$('helpDialog'),proj=$('projectorBtn'),mute=$('muteBtn');
    $('help').onclick=()=>dialog.showModal();$('closeHelp').onclick=()=>dialog.close();
    proj.onclick=()=>{const v=document.body.classList.toggle('projector');proj.setAttribute('aria-pressed',String(v));};
    function paintMute() {
      SchoolRoom.paintSound(mute, true);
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
      else if(/^[1-9]$/.test(k)&&Number(k)<=data.stops.length&&!document.querySelector('dialog[open]'))open(Number(k)-1,true);
    },true);
  }
  window.CourtyardStudio=Object.freeze({start});
})();
