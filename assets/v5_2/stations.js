(() => {
  'use strict';
  const {html, text, escape} = EnglishUI;
  const art = (body, view = '0 0 240 135') => '<svg viewBox="'+view+'" class="station-art" aria-hidden="true" focusable="false">'+body+'</svg>';
  function panel(parent, title, vi) {
    const section=document.createElement('section');
    section.className='station-panel';
    const heading=document.createElement('h3');text(heading,title,vi);section.append(heading);parent.append(section);return section;
  }
  function button(parent, en, vi, action, cls='activity-pick') {
    const b=document.createElement('button');b.type='button';b.className=cls;text(b,en,vi);b.addEventListener('click',action);parent.append(b);return b;
  }
  function motion(el, frames) {
    if (SchoolRoom.moving) el.animate(frames,{duration:320,easing:'ease-out'});
  }
  const money = value => new Intl.NumberFormat('vi-VN').format(value)+' ₫';
  const menu=window.FoodCounter52;
  function resolveStationVisual(baseName, fallbackKey) {
    const inlineImage = window.__INLINE_TEXTURES__?.[fallbackKey];
    const fallbackSrc = inlineImage || 'assets/images/' + fallbackKey;
    const candidates = location.protocol === 'file:' && inlineImage ? [] :
      ['webp', 'gif', 'png', 'jpg'].map(ext => '../../assets/stations/' + baseName + '.' + ext);
    return { candidates, fallbackSrc };
  }
  function mountStationSlot(container, baseName, fallbackKey, captionText, rolesHtml) {
    const { candidates, fallbackSrc } = resolveStationVisual(baseName, fallbackKey);
    container.innerHTML =
      '<div class="station-media-slot">' +
        '<img class="station-media-img" alt="" decoding="async">' +
        '<div class="station-media-hud">' +
          '<div class="station-media-badges">' + rolesHtml + '</div>' +
          '<div class="station-media-caption">' + captionText + '</div>' +
        '</div>' +
      '</div>';
    const img = container.querySelector('.station-media-img');
    let idx = 0;
    const tryNext = () => {
      if (idx < candidates.length) {
        img.src = candidates[idx++];
      } else {
        img.onerror = null;
        img.src = fallbackSrc;
      }
    };
    img.onerror = tryNext;
    tryNext();
  }
  const turns=[
    ['Partner','We present in ten minutes. What can we do?','Mười phút nữa nhóm mình thuyết trình. Bây giờ chúng mình làm gì đây?','Ask about a solution','Hỏi cách giải quyết','worried'],
    ['You','I’m really sorry I forgot the photos.','Mình thật sự xin lỗi vì đã quên mang ảnh.','I’m really sorry …','Nói rõ lý do xin lỗi','sorry'],
    ['You','I’ll put the digital copies on the slides now.','Mình sẽ chèn ảnh số vào bài trình chiếu ngay.','I’ll + base verb','Đề xuất cách khắc phục','hopeful'],
    ['Partner','That’s okay. Thanks for adding the photos.','Không sao đâu. Cảm ơn bạn đã chèn ảnh nhé.','That’s okay. / No problem.','Đáp lại lời xin lỗi','pleased']
  ];
  function apology(parent,state,playLine) {
    const box=panel(parent,'Apologising and responding','Luyện xin lỗi và đáp lời');
    const layout=document.createElement('div');layout.className='dialogue-exhibit';box.append(layout);
    const picture=document.createElement('div');picture.className='cast-art';
    const speech=document.createElement('div');speech.className='speech-panel';speech.setAttribute('aria-live','polite');
    const line=document.createElement('div');line.className='turn-picks';box.append(line);layout.append(picture,speech);
    function show(i,animate) {
      state.turn=i;const [who,en,vi,form,meaning]=turns[i],right=who==='You';
      const badges =
        '<span class="station-role-chip' + (!right ? ' is-active' : '') + '">Partner</span>' +
        '<span class="station-role-chip' + (right ? ' is-active' : '') + '">You</span>';
      mountStationSlot(picture, 'g9_apology_corner', 'Lop_hoc_1_clean.jpg', escape(who) + ' · ' + html(form, meaning), badges);
      speech.innerHTML='<span class="eyebrow">'+escape(who)+'</span><p class="language-key">'+html(form,meaning)+'</p>';
      const utterance=document.createElement('button');
      utterance.type='button';
      utterance.className='model-line speech-line dialogue-turn';
      utterance.innerHTML=PBCListening.speakerIcon+html(en,vi);
      speech.querySelector('.language-key').before(utterance);
      LessonVoice.portrait(speech.querySelector('.eyebrow'),right?'boy':'girl');
      utterance.onclick=()=>playLine(en,speaking=>utterance.classList.toggle('is-speaking',speaking));
      if(animate)utterance.click();
      [...line.children].forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
      if(animate)motion(speech,[{transform:'translateY(5px)',opacity:.4},{transform:'none',opacity:1}]);
    }
    [['Ask','Hỏi'],['Apologise','Xin lỗi'],['Offer a solution','Đề xuất cách khắc phục'],['Respond','Đáp lời']].forEach(([en,vi],i)=>button(line,en,vi,()=>show(i,true)));
    show(state.turn??0,false);
  }
  function memoryArt(i) {
    const pictures=[
      '<path d="m56 77 20-35q24-4 45 10 23-13 44-9l19 34q-32-3-62 12-30-14-66-12z" fill="#fff8df" stroke="#36786d" stroke-width="4"/><path d="m121 52 1 35m-42-31q17 0 31 8m19 2q13-7 26-9" fill="none" stroke="#c49452" stroke-width="3"/>',
      '<circle cx="171" cy="35" r="12" fill="#e6b463"/><path d="m33 89 38-41 23 24 23-35 47 54" fill="#8daf96"/><path d="m85 95 40-54 50 54z" fill="#cd8b52" stroke="#6e5340" stroke-width="2"/><path d="m122 95 7-30 16 30z" fill="#265d59"/><path d="M35 98h168" stroke="#41766a" stroke-width="3"/>',
      '<path d="M31 28q85 29 177-4" stroke="#457368" fill="none" stroke-width="3"/><path d="m57 35 17 4-10 17z" fill="#b9684b"/><path d="m103 41 17 0-9 19z" fill="#dbaa50"/><path d="m150 38 18-4-6 20z" fill="#5e9589"/><ellipse cx="122" cy="71" rx="29" ry="10" fill="#ebc789" stroke="#915735" stroke-width="3"/><path d="M93 71v22q28 15 58-1V71q-30 15-58 0" fill="#b76e45"/><path d="m101 78 7 14 8-11 8 14 9-14 8 9" fill="none" stroke="#f2cc86" stroke-width="2"/>'
    ];return art(pictures[i]);
  }
  function memories(parent,data,copy,state) {
    const box=panel(parent,'Open a memory','Mở một thẻ kỷ niệm');
    const grid=document.createElement('div');grid.className='memory-picks';box.append(grid);
    const detail=document.createElement('article');detail.className='memory-detail';detail.setAttribute('aria-live','polite');box.append(detail);
    function choose(i,animate) {
      state.story=i;const story=data.stories[i],vi=copy.stories[i];
      [...grid.children].forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
      detail.innerHTML='<p class="language-key">'+html(vi[3],vi[4])+'</p><p class="model-line">'+html(story.ever,vi[1])+'</p><p>'+html('Yes, I have. '+story.text,(i===1?'Mình đi rồi. ':'Mình từng tham gia rồi. ')+vi[0])+'</p><p>'+html(story.when,vi[2])+'</p>';
      if(animate)motion(detail,[{transform:'translateY(6px)',opacity:.6},{transform:'none',opacity:1}]);
    }
    data.stories.forEach((story,i)=>{const b=button(grid,story.name,copy.storyVi[i],()=>choose(i,true),'memory-card');b.insertAdjacentHTML('afterbegin',memoryArt(i));});
    choose(state.story??0,false);
  }
  function roles(parent,data,copy,state) {
    const three=data.grade===9;
    const box=panel(parent,three?'Round-table interview':'At your table',three?'Phỏng vấn theo vòng':'Đóng vai tại bàn');
    const board=document.createElement('div');board.className='role-exhibit';box.append(board);
    const diagram=document.createElement('div');diagram.className='role-diagram';diagram.setAttribute('aria-hidden','true');
    const rotor=document.createElement('div');rotor.className='role-rotor';diagram.append(rotor);
    const roles=three?[1,0,2]:[0,1],count=roles.length;
    ['A','B','C'].slice(0,count).forEach((letter,i)=>{
      const angle=(i*360/count-(three?90:180))*Math.PI/180;
      const token=document.createElement('span');token.className='role-token role-'+letter;
      token.style.left=(50+Math.cos(angle)*34)+'%';token.style.top=(50+Math.sin(angle)*34)+'%';
      const label=document.createElement('b');label.textContent=letter;token.append(label);rotor.append(token);
    });
    const tasks=document.createElement('div');tasks.className='role-assignments';tasks.setAttribute('aria-live','polite');board.append(diagram,tasks);
    function paint() {
      const step=state.rotation||0;rotor.style.setProperty('--turn',step*360/count+'deg');
      tasks.replaceChildren();
      for(let i=0;i<count;i++){
        const j=roles[(i+step)%count],name=copy.roleLabels[j];
        const row=document.createElement('article');row.className='role-task role-'+String.fromCharCode(65+i);
        row.dataset.leading=String(name===(three?'Interviewer':'Customer'));
        rotor.children[i].title=String.fromCharCode(65+i)+' · '+name;
        const h=document.createElement('h4');h.textContent=String.fromCharCode(65+i)+' · '+name;row.append(h);
        const p=document.createElement('p');text(p,copy.roleTasks[j],data.role.roles[j].text);row.append(p);tasks.append(row);
      }
    }
    button(box,three?'Rotate Roles':'Swap Roles',three?'Luân phiên vai':'Đổi vai',()=>{state.rotation=(state.rotation||0)+1;paint();motion(tasks,[{opacity:.5,transform:three?'translateY(4px)':'perspective(650px) rotateY(9deg)'},{opacity:1,transform:'none'}]);},'action rotate-roles');
    paint();
  }
  window.StationActivities=Object.freeze({menu,apology,memories,roles,button,money});
})();
