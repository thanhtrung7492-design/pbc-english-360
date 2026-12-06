(() => {
  'use strict';
  const {html, text, escape} = EnglishUI;
  const art = (body, view = '0 0 240 135') => '<svg viewBox="'+view+'" class="station-art" aria-hidden="true" focusable="false">'+body+'</svg>';
  const shadow = '<ellipse cx="122" cy="112" rx="74" ry="8" fill="#ccdcd1"/>';
  const steam = '<g class="steam" fill="none" stroke="#68a195" stroke-width="3" stroke-linecap="round"><path d="M97 59q10-10 3-17t4-16"/><path d="M119 57q11-11 3-20t4-16"/><path d="M141 58q9-9 3-16t3-13"/></g>';
  function foodArt(index) {
    if (index >= 4) {
      const fill = ['#93c6cc','#ed9b39','#e1bc53'][index-4];
      return art(shadow+'<g class="glass-drawing"><path d="M91 32h56l-6 73q-21 11-43 0z" fill="#eff9ee" stroke="#27675e" stroke-width="3"/><path d="M97 54q10-6 24-1t20-1l-4 48q-19 8-35 0z" fill="'+fill+'"/><path d="m123 62 12-41 15-8" fill="none" stroke="#296b61" stroke-width="4"/><g fill="#fff" opacity=".7"><rect x="101" y="57" width="11" height="10" rx="2" transform="rotate(-15 106 62)"/><rect x="124" y="67" width="10" height="9" rx="2"/></g><circle cx="145" cy="37" r="13" fill="#f7d67c" stroke="#bd652f" stroke-width="3"/><path d="m145 25 0 24m-11-12h22m-18-8 14 16" stroke="#fff6c8" stroke-width="2"/></g>');
    }
    if (index===3 || index===0) return art(shadow+'<ellipse cx="120" cy="90" rx="72" ry="23" fill="#f3f1dc" stroke="#28685f" stroke-width="3"/><g fill="'+(index===3?'#d58b42':'#aa6034')+'" stroke="#925126" stroke-width="2">'+(index===3?'<rect x="73" y="71" width="65" height="15" rx="7" transform="rotate(-13 105 78)"/><rect x="94" y="82" width="65" height="16" rx="7" transform="rotate(-14 126 90)"/>':'<path d="M73 85q0-32 35-36 30-7 42 17l15-4 4 8-18 9q-24 23-78 6z"/>')+'</g><path d="M64 89q-2-15 14-16-1 12-14 16m9 5q9-14 19-9-5 11-19 9" fill="#3a8163"/>');
    return art(shadow+steam+'<path d="M51 72q7 38 67 39 53 1 71-39" fill="#477e76" stroke="#245b55" stroke-width="3"/><ellipse cx="120" cy="73" rx="69" ry="17" fill="'+(index===2?'#f1d492':'#c98949')+'" stroke="#f2ead0" stroke-width="6"/><g fill="none" stroke="#f9dfa5" stroke-width="3"><path d="M65 74q15-13 29 0t31 0t36-1"/><path d="M80 81q12-14 31-4t29 1t27-2"/></g><g fill="#5b8656"><ellipse cx="102" cy="67" rx="10" ry="4" transform="rotate(-18 102 67)"/><ellipse cx="116" cy="68" rx="8" ry="4" transform="rotate(26 116 68)"/></g><path d="m145 70 39-40m-30 43 45-38" stroke="#825c3a" stroke-width="4" stroke-linecap="round"/>');
  }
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
  function menu(parent, data, copy, state) {
    const box=panel(parent,'At the food counter','Tại quầy ẩm thực');
    const grid=document.createElement('div');grid.className='food-exhibit';
    const picks=document.createElement('div');picks.className='food-picks';picks.setAttribute('role','group');picks.setAttribute('aria-label','Food and drink menu');
    const card=document.createElement('article');card.className='menu-front';card.setAttribute('aria-live','polite');grid.append(picks,card);box.append(grid);
    function show(i, animate) {
      state.food=i;const [name,price,available]=data.prices[i],part=copy.portions[i],vi=copy.portionsVi[i];
      [...picks.children].forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
      card.innerHTML='<div class="menu-picture">'+foodArt(i)+'</div><div class="menu-vocab"><h4>'+html(name,copy.menuWords[i])+'</h4><span class="menu-price">'+money(price)+'</span></div><p class="model-line">'+html('How much is '+part+'? — It’s '+price.toLocaleString('en-GB')+' dong.','Giá '+vi+' là bao nhiêu? — '+price.toLocaleString('vi-VN')+' đồng.')+'</p><p class="model-line">'+(available?html('I’d like '+part+', please.','Cho mình '+vi+' nhé.'):html('Sorry, the roast chicken is sold out.','Xin lỗi, quầy đã hết gà quay.'))+'</p>';
      if(animate)motion(card.querySelector('.menu-picture'),i>=4?[{transform:'rotate(-5deg)'},{transform:'rotate(3deg)',offset:.56},{transform:'none'}]:[{transform:'perspective(600px) rotateY(-15deg)',opacity:.6},{transform:'none',opacity:1}]);
    }
    data.prices.forEach(([name,price,available],i)=>{
      const b=button(picks,name,copy.menuWords[i],()=>show(i,true));const cost=document.createElement('span');cost.className='menu-cost';cost.textContent=money(price);b.append(cost);
      if(!available){const sold=document.createElement('small');sold.className='sold-out';text(sold,'Sold out','Hết món');b.append(sold);}
    });
    show(state.food??1,false);
  }
  function resolveStationVisual(baseName, fallbackKey) {
    const inlineMap = window.__INLINE_TEXTURES__;
    const fallbackSrc = (inlineMap && inlineMap[fallbackKey]) ? inlineMap[fallbackKey] : fallbackKey;
    const candidates = ['webp', 'gif', 'png', 'jpg'].map((ext) => '../../assets/stations/' + baseName + '.' + ext);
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
  function apology(parent,state) {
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
      mountStationSlot(picture, 'g9_apology_corner', 'assets/images/Lop_hoc_1_v2.webp', escape(who) + ' · ' + html(form, meaning), badges);
      speech.innerHTML='<span class="eyebrow">'+escape(who)+'</span><p class="model-line">'+html(en,vi)+'</p><p class="language-key">'+html(form,meaning)+'</p>';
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
