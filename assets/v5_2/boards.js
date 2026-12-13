/* Lesson artwork is typeset from selectable lesson text at launch, independent of the photographs. */
(() => {
  'use strict';
  const seven={
    title:'Food and Drink', vn:'Đồ ăn và thức uống',
    goals:[['Read a menu','Đọc thực đơn'],['Order a meal','Gọi món'],['Act out a dialogue','Diễn lại hội thoại']],
    notes:[
      ['How much + uncountable noun + …?', 'Hỏi lượng với danh từ không đếm được.'],
      ['How much beef noodle soup would you like? — Just a little, please.', 'Bạn muốn ăn bao nhiêu phở bò? — Cho mình một ít thôi.'],
      ['How many + plural countable noun + …?', 'Hỏi số lượng với danh từ đếm được số nhiều.'],
      ['How many spring rolls would you like? — Two, please.', 'Bạn muốn ăn mấy chiếc nem rán? — Cho mình hai chiếc.'],
      ['How much is a glass of lemonade? — It’s 20,000 dong.', 'Một ly nước chanh giá bao nhiêu? — 20.000 đồng.'],
      ['Quantifiers: some / a lot of / lots of', 'Từ chỉ lượng. Dùng some để nói một ít hoặc một vài, a lot of và lots of để nói nhiều.'],
      ['We have some rice, a lot of vegetables and lots of eggs.', 'Chúng mình có một ít gạo, nhiều rau và nhiều trứng.']
    ]
  };
  const nine={
    title:'Our Experiences',vn:'Những trải nghiệm của chúng ta',
    goals:[['Apologise and reply','Xin lỗi và đáp lời'],['Share an experience','Kể một trải nghiệm'],['Interview a partner','Phỏng vấn bạn học']],
    notes:[
      ['Present perfect: Have you ever + V3/ed …?', 'Dùng thì hiện tại hoàn thành để hỏi về trải nghiệm tính đến nay. V3/ed là quá khứ phân từ, chẳng hạn như been hoặc taken.'],
      ['Have you ever been to an English club meeting? — Yes, I have. / No, I haven’t.', 'Bạn đã từng đến CLB tiếng Anh chưa? — Mình đi rồi. / Mình chưa đi bao giờ.'],
      ['When did you go? — I went last week.', 'Bạn đi khi nào? — Mình đi tuần trước. Khi kể về một lần cụ thể đã kết thúc, dùng thì quá khứ đơn.'],
      ['I’m really sorry I forgot the photos.', 'Mình thật sự xin lỗi vì đã quên mang ảnh.'],
      ['That’s okay. / No problem.', 'Không sao đâu. / Không có gì đâu.'],
      ['I’ll put the digital copies on the slides now.', 'Mình sẽ chèn ảnh lưu trong điện thoại vào bài trình chiếu ngay.']
    ]
  };
  const info=g=>Number(g)===7?seven:nine;
  const corners={
    led:[[1027.5,604.5],[1247,604],[1245,730.5],[1023.5,729]],
    left:[[2722,232],[2922,230],[2921,505],[2720,494]],
    middle:[[2931,228],[3145.5,231],[3146,510.5],[2930,508]],
    right:[[3152,231.5],[3355,240],[3356,502.5],[3152,511.5]],
    white:[[3368.5,258.5],[3603.5,271.5],[3602.5,480.5],[3368.5,500.5]]
  };
  const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
  const chalk='"Segoe Print","Comic Sans MS",cursive',sans='"Segoe UI",Arial,sans-serif';
  const cream='#fffcec',gold='#ffe08c',sky='#aae6ff',mint='#a6f6ce',peach='#ffb49d';
  function paint(c,g,part,vi,done){
    const white=part==='white',led=part.startsWith('led'),food=g===7,d=info(g);
    const w=white?244:led?220:210,h=white?240:led?126:270,mid=w/2;
    c.canvas.width=w*3;c.canvas.height=h*3;c.scale(3,3);
    c.textAlign='center';c.textBaseline='middle';c.lineJoin=c.lineCap='round';
    function put(s,y,size,col=cream,x=mid,width=w-17,font=sans,weight=650){
      c.font=weight+' '+size+'px '+font;c.fillStyle=col;c.fillText(s,x,y,width);
    }
    function pen(path,col,width=2){c.strokeStyle=col;c.lineWidth=width;c.stroke(new Path2D(path))}
    function wash(...colors){
      const k=c.createLinearGradient(0,0,w,h);colors.forEach((v,i)=>k.addColorStop(i/(colors.length-1),v));
      c.fillStyle=k;c.fillRect(0,0,w,h);
    }
    function title(str,y=24,size=20){
      put(str,y,size,gold,mid,191,chalk);
      pen('M28 '+(y+17)+'q78 -6 154 -2m-147 3 102 1',sky,1.5);
    }
    if(led){
      const leaf=food?'#48efd8':'#7fcfff';
      wash(...(food?['#056980','#063d58','#042841']:['#164e91','#0b3374','#152659']));
      for(let i=0;i<5;i++)pen('M-6 '+(103+i*5)+'Q53 '+(83+i*7)+' 106 '+(111+i*6)+'T230 '+(94+i*6),leaf+'55',1);
      pen('M5 22V5H23M197 5H215V22M5 104V121H23M215 104V121H197',leaf,1.5);
      c.shadowColor=leaf;c.shadowBlur=5;
      const left=(s,y,z,col=cream)=>put(s,y,z,col,43,74,sans,750);
      const right=(s,y,z,col=cream)=>put(s,y,z,col,157,108,sans,750);
      if(part==='led0'){
        pen('M19 33Q32 27 43 38Q55 27 68 33V63Q56 57 43 68Q32 57 19 63ZM43 38V68M26 40L36 43M26 48L36 52M50 43L61 40M50 52L61 48M43 26V14M32 26L26 18M54 26L60 18',gold,2.5);
        left('Phan Boi Chau',80,11.5);left('Secondary School',97,10,gold);
        right('ENGLISH',43,21);right(food?'DISCOVERY':'STUDIO',68,19,gold);
        right(done?'UNIT 5':food?'GRADE 7':'GRADE 9',92,14,leaf);
      }else if(part==='led1'){
        left('UNIT',37,17,leaf);left('5',78,56,gold);
        right(food?'FOOD':'OUR',vi?36:48,24);right(food?'AND DRINK':'EXPERIENCES',vi?63:76,20,gold);
        if(vi){right(food?'Đồ ăn và':'Những trải nghiệm',87,13);right(food?'thức uống':'của chúng ta',102,13)}
      }else{
        left('3',50,52,gold);left('STATIONS',84,13);if(vi)left('TRẠM HỌC',100,11,leaf);
        right('Select the door',vi?40:50,16);right('to enter.',vi?62:73,19,gold);
        if(vi){right('Chọn cửa',85,13);right('để vào lớp.',100,13)}
      }
      c.shadowBlur=0;c.fillStyle='#baffff20';
      for(let x=1;x<w;x+=2)for(let y=1;y<h;y+=2)c.fillRect(x,y,.61,.61);
      return;
    }
    if(white){
      const ink='#143e4b',green='#09664e';
      wash('#e2e6e4','#fffefa','#fbfaf7','#edece6');
      put('Lesson goals',27,22,ink,122,212,chalk);
      put(vi?'Mục tiêu và tiến độ':'& progress',51,vi?15.5:19,green);
      pen('M39 66Q122 60 205 65M52 68L155 67','#ce8a31',1.8);
      d.goals.forEach(([en,vn],i)=>{
        const y=98+49*i;
        put('0'+(i+1),y,15,green,23,27);
        put(en,y-(vi?8:0),16.5,ink,116,149);
        if(vi)put(vn,y+10,13.5,'#336456',116,148,sans,550);
        if(i<2)pen('M15 '+(y+24)+'h214','#abbfb6',1);
        c.beginPath();c.roundRect(201,y-11,22,22,5);c.strokeStyle='#50816e';c.lineWidth=1.7;c.stroke();
        if(done){c.fillStyle=green;c.fill();pen('M206 '+(y-1)+'l5 5 8 -10','#fff',3.2)}
      });
      return;
    }
    c.shadowBlur=2;c.shadowColor='#12362d87';
    if(part==='left'){
      title('Unit 5',30,27);
      if(food){
        pen('M51 112Q54 146 91 155L92 160H119L120 155Q156 144 158 112C157 89 50 89 51 112C53 128 156 128 158 112ZM62 132Q105 150 146 132',cream,2.7);
        pen('M61 110q8 -9 16 0t16 0t16 0t16 0t16 0M111 110L157 62M119 112L165 71',gold,2.6);
        pen('M78 91C89 81 65 74 78 62M100 89C112 76 90 76 101 60M119 89Q128 83 123 72',mint,2.1);
      }else{
        pen('M68 100L169 62L132 136L109 115L92 132L91 110ZM91 110L169 62L109 115L92 132',gold,2.5);
        c.setLineDash([3,5]);pen('M33 132Q68 160 83 135C92 111 51 114 65 141Q76 167 112 146',cream,2);c.setLineDash([]);
        pen('M36 91Q35 81 48 82Q53 61 69 75Q81 69 84 79M37 94H64',sky);
      }
      pen('M42 65V81M34 73H50M160 145V157M154 151H166',peach,2);
      put(food?'Food and':'Our',190,25,cream,mid,188,chalk);
      put(food?'Drink':'Experiences',221,26,sky,mid,191,chalk);
      if(vi)put(d.vn,250,14.5,mint,mid,194,sans,550);
    }else if(food&&part==='middle'){
      title('How much',19,20);
      put('+ uncountable noun + …?',50,15,sky);
      put('How much beef noodle',73,16.2);put('soup would you like?',93,16.2);
      put('Just a little, please.',116,16.6,mint,mid,192,chalk);
      pen('M26 136Q100 132 184 135',peach,1.3);
      put('How many',157,20,gold,mid,190,chalk);
      put('+ plural countable noun + …?',181,14.5,sky);
      put('How many spring rolls',204,16.5);put('would you like?',224,16.5);
      put('Two, please.',248,17,mint,mid,188,chalk);
    }else if(food){
      title('Asking the price',20,19);
      put('How much is a glass',61,16.6);put('of lemonade?',82,16.6);
      put('It’s 20,000 dong.',107,17.4,mint,mid,190,chalk);
      if(vi)put('Một ly có giá 20.000 đồng.',131,13.5,sky);
      pen('M26 147Q104 144 183 147',peach,1.4);
      put('Quantifiers',170,19.5,gold,mid,180,chalk);
      put('some / a lot of / lots of',196,16,sky);
      put('We have some rice',221,16);put('and lots of eggs.',241,16);
    }else if(part==='middle'){
      title('Present perfect',21,19);
      put('Have you ever + V3/ed …?',57,15.6,sky);
      put('Have you ever',86,18);put('been to the English club?',107,15);
      put('Yes, I have. / No, I haven’t.',135,15.7,mint);
      if(vi)put('Bạn đã từng đến CLB tiếng Anh chưa?',158,11.6,sky);
      pen('M25 176Q106 172 185 175',peach,1.35);
      put('Past simple',195,18,gold,mid,185,chalk);
      put('When did you go?',221,16.4);put('I went last week.',244,16.8,mint);
    }else{
      title('Apologising',21,20);
      put('I’m really sorry',63,18);put('I forgot the photos.',85,17.5);
      if(vi){put('Mình thật sự xin lỗi vì',110,14,sky);put('đã quên mang ảnh.',128,14,sky)}
      pen('M24 146Q100 142 185 146',peach,1.35);
      put('Responding',168,19,gold,mid,180,chalk);
      put('That’s okay.',197,18,mint);put('No problem.',219,18,mint);
      if(vi)put('Không sao đâu.',245,15,sky);
    }
  }
  // Each column interpolates between the original panel edges. 2x sampling keeps small accents crisp.
  function project(c,plate,points,ox,oy){
    const [[x,y],[r,t],[u,v],[l,b]]=points;
    const left=Math.round((x+l-2*ox)),n=Math.round(r+u-x-l);
    for(let i=0;i<n;i++){
      const k=(i+.5)/n,top=y+(t-y)*k,base=b+(v-b)*k;
      c.drawImage(plate,i*plate.width/n,0,plate.width/n,plate.height,left+i,(top-oy)*2,1,(base-top)*2);
    }
  }
  function create(g,vi=true,preview=false){
    const atlas=canvas(1840,1488),ctx=atlas.getContext('2d'),panel=canvas(1,1),p=panel.getContext('2d');
    for(let i=0;i<3;i++){
      paint(p,g,'led'+i,vi,preview);ctx.save();ctx.translate(i*512,0);
      ctx.shadowColor='#45ffee88';ctx.shadowBlur=15;
      ctx.fillStyle='#043452';ctx.fillRect(26,18,438,249);ctx.shadowBlur=0;
      project(ctx,panel,corners.led,1012,596);
      ctx.globalCompositeOperation='destination-out';ctx.fillStyle='black';
      ctx.fill(new Path2D('M208 0L225 0L219.4 187L229 192L224 308H187L193 192L202 187Z'));
      ctx.restore();
    }
    for(const id of ['left','middle','right','white']){
      paint(p,g,id,vi,false);project(ctx,panel,corners[id],2704,55);
    }
    paint(p,g,'white',vi,true);project(ctx,panel,corners.white,3360,-232);
    return atlas;
  }
  window.UnitBoards=Object.freeze({create,info,corners});
})();
