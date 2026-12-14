// Unit 5 · Our Experiences. Every stroke is drawn locally, even in file://.
// A small single-line alphabet uses a 20-unit cap height and a 14-unit x-height.
// It keeps the handwriting independent of which fonts are installed on the phone.
(() => {
  'use strict';
  const glyphs = {
    ' ':[8,''],
    A:[19,'M1 24 Q5 12 10 3 Q13 11 17 24 M4 17 L15 16'],
    E:[16,'M14 4 Q9 3 2 5 L2 24 L14 23 M2 14 L12 13'],
    H:[19,'M2 4 L2 24 M16 3 L16 24 M2 14 L16 13'],
    I:[11,'M1 5 L10 4 M6 4 L5 24 M1 24 L10 23'],
    N:[20,'M2 24 L2 4 Q9 12 17 24 L17 3'],
    O:[20,'M11 4 C1 2 -3 24 9 24 C20 24 22 4 11 4'],
    P:[17,'M2 24 L2 5 C17 0 21 16 3 15'],
    U:[19,'M2 4 C2 12 -1 25 9 24 Q17 24 16 4'],
    V:[19,'M1 4 Q4 13 9 24 L17 3'],
    Y:[18,'M1 4 L9 14 L16 3 M9 14 L9 24'],
    a:[16,'M12 12 C8 5 0 13 2 21 Q5 29 12 17 M12 10 Q11 22 14 24'],
    b:[16,'M2 3 L2 23 C3 8 14 6 13 16 Q13 25 3 24'],
    c:[14,'M11 12 C8 6 1 12 2 19 Q3 27 12 22'],
    d:[16,'M13 12 C6 5 -1 17 3 23 Q9 27 13 15 M13 3 Q12 19 14 24'],
    e:[15,'M2 18 C16 17 14 9 9 10 C-1 11 -2 30 13 22'],
    f:[12,'M11 4 Q4 0 4 11 L5 25 M1 12 L10 12'],
    g:[16,'M12 12 C5 5 -1 18 3 22 Q9 25 13 14 M13 10 Q15 37 3 30'],
    h:[16,'M2 3 L2 24 C3 9 14 3 13 17 L13 24'],
    i:[7,'M3 10 L3 24 M3 4 L3 4.5'],
    j:[8,'M5 10 Q7 33 0 30 M5 4 L5 4.5'],
    k:[15,'M2 3 L2 24 M12 10 L2 19 M7 15 L13 24'],
    l:[8,'M3 3 Q1 23 5 24'],
    m:[23,'M2 11 L2 24 Q3 11 8 10 Q12 9 11 23 Q12 10 17 10 Q21 10 20 24'],
    n:[16,'M2 10 L2 24 C4 10 13 3 13 19 L13 24'],
    o:[16,'M8 10 C1 10 -1 24 7 24 C15 24 16 10 8 10'],
    p:[16,'M2 11 L2 31 M2 19 C7 1 18 14 11 21 Q8 25 2 23'],
    q:[16,'M12 12 C7 5 0 15 2 22 Q7 28 12 15 M12 10 L14 31'],
    r:[13,'M2 10 L2 24 Q3 9 11 11'],
    s:[14,'M11 11 Q5 8 2 13 C0 17 13 16 11 21 Q10 26 2 23'],
    t:[12,'M5 6 C6 16 2 26 10 23 M1 12 L10 11'],
    u:[16,'M2 10 Q0 35 13 16 M13 10 L14 24'],
    v:[15,'M1 10 L7 24 L13 10'],
    w:[21,'M1 11 Q2 18 5 24 L10 12 L14 24 Q18 18 19 10'],
    x:[15,'M2 11 L13 24 M12 10 L2 24'],
    y:[15,'M1 10 Q3 17 7 23 M13 10 Q8 28 3 31'],
    z:[15,'M2 11 L13 10 L2 24 L13 23'],
    '5':[17,'M14 4 L4 4 L3 13 C19 6 17 29 2 23'],
    '3':[15,'M1 6 Q10 0 11 7 Q12 11 6 13 C17 12 14 26 2 23'],
    '?':[15,'M2 8 C4 1 15 3 12 10 Q5 14 6 18 M6 23 L6 24'],
    '!':[8,'M4 4 L3 18 M3 23 L3 24'],
    ',':[8,'M4 22 Q5 25 2 28'],
    '.':[8,'M4 23 L4 24'],
    "'":[7,'M4 4 L2 9'],
    '+':[17,'M2 15 L15 15 M8 9 L8 21'],
    '/':[14,'M12 4 L2 26'],
    '-':[13,'M2 17 L10 16']
  };
  const white='#fffef0', gold='#ffe187', blue='#9cedff', pink='#ffb7c4';
  function canvas(w,h){
    const image=document.createElement('canvas');
    image.width=w;image.height=h;
    return image;
  }
  function blackboard(four,left){
    const sheet=canvas(720,920);
    const c=sheet.getContext('2d',{willReadFrequently:true});
    c.scale(2,2);
    c.lineCap='round';c.lineJoin='round';
    // Repeatable small variations along the chalk line. Zero per-frame work.
    let seed=(four?419:609)+(left?7:13);
    function random(){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      return seed/4294967296;
    }
    function stroke(d,color=white,w=3){
      const path=new Path2D(d);
      c.strokeStyle=color;c.lineWidth=w;c.stroke(path);
      c.save();c.translate(random()-.5,random()-.5);c.globalAlpha=.48;c.lineWidth=w*1.3;c.stroke(path);c.restore();
    }
    function words(text,x,y,px,max,color=white,center=false){
      const letters=Array.from(text,k=>glyphs[k]);
      const width=letters.reduce((a,[w])=>a+w+1,0);
      const sy=px/20,sx=Math.min(sy,max/width);
      c.save();c.translate(center?x-sx*width/2:x,y);
      c.transform(sx,0,-sy*.055,sy,0,0);
      c.translate(0,-24);
      for(const [w,d] of letters){
        c.save();c.translate(0,(random()-.5)*.86);c.translate(w/2,16);
        c.rotate((random()-.5)*.058);c.translate(-w/2,-16);
        if(d)stroke(d,color,2.05+random()*.25);
        c.restore();c.translate(w+1,0);
      }
      c.restore();
    }
    function star(x,y,k,color){
      c.save();c.translate(x,y);c.scale(k,k);
      stroke('M0 -10 L3 -2 L12 -2 L5 3 L7 12 L0 6 L-8 11 L-5 3 L-12 -2 L-3 -3 Z',color,2.4);c.restore();
    }
    function bullet(x,y,color){
      c.save();c.translate(x,y);stroke('M0 0 L18 -1 M10 -8 L19 -1 L11 7',color,3.3);c.restore();
    }
    if(left){
      star(61,49,1.26,pink);star(298,47,1.13,blue);
      words('Unit 5',180,71,47,171,gold,true);
      words('Our Experiences',180,121,34,315,white,true);
      stroke('M24 139 Q142 132 337 138 M82 144 Q192 139 290 143',blue,2.1);
      const examples=four?['go camping','go on an eco-tour','explore a cave']:['visit a craft village','make pottery','shape the clay'];
      examples.forEach((text,i)=>{
        const y=196+i*52;
        bullet(28,y-10,[pink,gold,blue][i]);
        words(text,61,y,30,271,white);
      });
      if(four){
        // Mountain ridge, moon, pines and a pitched tent.
        stroke('M75 362 L112 332 L147 359 L185 319 L235 361 M99 343 L109 346 L114 351 L122 340 M161 345 L181 341 L191 351 L199 332',blue,2.7);
        stroke('M113 421 L170 359 L216 420 Z M170 359 L227 367 L263 416 L216 420 M148 420 L170 382 L188 420 M162 351 L177 366 M176 350 L164 366',gold,3.2);
        for(const x of [54,93,292]){
          c.save();c.translate(x,424);if(x===93)c.scale(.7,.7);
          stroke('M0 -78 L-13 -58 L-6 -58 L-21 -37 L-10 -37 L-26 -13 L25 -14 L10 -37 L20 -37 L7 -58 L13 -58 Z M0 -14 L0 0',white,2.5);c.restore();
        }
        stroke('M37 425 Q176 420 327 425 M259 323 A15 15 0 1 0 276 343 Q254 345 259 323',gold,2.6);
        star(223,327,.67,pink);star(43,340,.7,gold);
      }else{
        // Two pots on a wheel beside a sprig of leaves.
        stroke('M95 422 Q176 413 272 419 M86 428 Q185 421 259 427',blue,2.8);
        stroke('M123 326 Q155 322 188 326 L188 332 L180 333 Q175 344 194 359 Q212 380 187 412 L126 414 Q99 381 119 358 Q138 344 131 332 L123 332 Z M132 332 L180 333 M121 358 Q157 362 193 358 M118 395 Q151 401 198 394',gold,3.4);
        stroke('M120 376 L134 365 L149 382 L163 365 L179 382 L194 369 M218 373 Q246 377 274 373 Q281 397 261 411 L232 411 Q215 399 218 373 M220 384 Q249 388 273 384',pink,3);
        stroke('M88 414 Q106 369 74 337 M87 362 Q60 356 58 336 Q79 336 87 362 M91 380 Q88 351 108 345 Q111 363 91 380 M91 398 Q65 393 61 371 Q88 373 91 398',blue,2.8);
        star(241,340,1,gold);star(296,380,.58,white);
      }
    }else{
      words('Present perfect',180,62,35,312,gold,true);
      stroke('M23 82 Q157 76 329 80 M72 87 L248 85',pink,2.55);
      stroke('M31 107 Q168 103 328 108 L326 172 Q146 168 29 173 Z',blue,2.6);
      words('have / has + V3',179,152,31,267,white,true);
      words('Have you ever',180,226,34,297,white,true);
      words(four?'been camping?':'made pottery?',180,271,34,296,gold,true);
      stroke('M65 287 Q177 282 284 287',gold,2.6);
      bullet(43,319,blue);words('Yes, I have.',79,331,30,237,white);
      bullet(43,369,pink);words("No, I haven't.",79,380,30,252,white);
      star(48,420,.89,gold);star(304,408,.79,pink);
      c.setLineDash([5,6]);stroke('M69 423 C119 455 172 388 150 405 Q128 428 171 431 Q198 433 221 413',white,2.5);c.setLineDash([]);
      stroke('M218 407 L274 392 L255 434 L242 418 L233 425 L233 415 L218 407 M233 415 L274 392 L242 418',blue,2.8);
    }
    const ink=c.getImageData(0,0,sheet.width,sheet.height);
    for(let j=3;j<ink.data.length;j+=4){
      if(ink.data[j])ink.data[j]*=random()<.045 ? .45 : .88+.12*random();
    }
    c.putImageData(ink,0,0);
    return sheet;
  }
  // The colour photograph is shared with the class 9/4 exhibit in Speaking Studio.
  // Keep the poles and dancers below the title band, inside the TV's original quad.
  function bambooSlide(frame){
    const slide=canvas(1260,660), c=slide.getContext('2d',{willReadFrequently:true});
    const w=frame.naturalWidth, h=frame.naturalHeight, crop=w*660/1260;
    c.imageSmoothingQuality='high';
    c.drawImage(frame,0,h-crop,w,crop,0,0,1260,660);
    const band=c.createLinearGradient(0,0,1260,0);
    band.addColorStop(0,'#092f43');band.addColorStop(1,'#104946');
    c.fillStyle=band;c.fillRect(0,0,1260,163);
    c.fillStyle='#ffda86';c.fillRect(0,161,1260,5);
    c.fillRect(37,27,8,108);
    c.fillStyle='#fff';c.font='bold 66px "Segoe UI",Arial,sans-serif';
    c.fillText('Bamboo Dancing',72,131);
    c.fillStyle='#ffe5a1';c.font='bold 34px "Segoe UI",Arial,sans-serif';
    c.fillText('UNIT 5   /   OUR EXPERIENCES',74,53);
    c.fillStyle='#e3fff8';c.font='bold 32px "Segoe UI",Arial,sans-serif';
    c.textAlign='right';c.fillText('ENGLISH 9',1218,57);
    c.font='600 30px "Segoe UI",Arial,sans-serif';c.fillText('GLOBAL SUCCESS',1218,114);
    return slide;
  }
  function lessonSlide(frame){
    // One full-bleed still from the corresponding Stories clip. The type sits
    // on the opposite side from the speaker, within the TV's safe margin.
    const slide=canvas(1260,660),c=slide.getContext('2d',{willReadFrequently:true});
    c.scale(2,2);
    c.imageSmoothingQuality='high';
    const sw=1115,sh=sw*330/630;
    c.drawImage(frame,0,130,sw,sh,0,0,630,330);
    const shade=c.createLinearGradient(0,0,630,0);
    const rgb='42,27,43';
    for(const [t,a] of [[0,.97],[.26,.91],[.45,.72],[.67,.04],[1,0]]){
      shade.addColorStop(t,'rgba('+rgb+','+a+')');
    }
    c.fillStyle=shade;c.fillRect(0,0,630,330);
    const x=28;
    function title(text,y,px,w,color,weight=700){
      c.font=weight+' '+px+'px "Segoe UI",Arial,sans-serif';
      c.textAlign='left';c.fillStyle=color;c.fillText(text,x,y,w);
    }
    const warm='#ffdb80';
    title('ENGLISH 9    /    GLOBAL SUCCESS',41,18,269,'#fffff2');
    c.fillStyle=warm;c.fillRect(x,61,85,3);
    title('UNIT 5',108,31,149,warm);
    c.shadowColor='rgba(3,21,30,.52)';c.shadowBlur=6;
    title('Our',170,62,185,'#ffffff',800);
    title('Experiences',226,55,320,'#ffffff',800);
    c.shadowBlur=0;
    const start=x+5;
    c.beginPath();c.moveTo(start,247);c.quadraticCurveTo(start+126,239,start+244,244);
    c.strokeStyle=warm;c.lineCap='round';c.lineWidth=3.4;c.stroke();
    title('Pottery in Thanh Ha',295,28,307,'#fff7d9',600);
    // Soft reflection on the display glass, below the black bezel.
    const light=c.createLinearGradient(140,-20,250,330);
    light.addColorStop(0,'rgba(207,237,255,.105)');
    light.addColorStop(.62,'rgba(186,219,236,.015)');
    light.addColorStop(1,'rgba(2,14,25,.06)');
    c.fillStyle=light;c.fillRect(0,0,630,330);
    return slide;
  }
  // Project a sheet onto its measured four corners. Inverse mapping avoids
  // cracks between strips. Four subpixel samples preserve the fine chalk.
  function projectSheet(ctx,sheet,quad){
    const [[x0,y0],[x1,y1],[x2,y2],[x3,y3]]=quad;
    const X=quad.map(p=>p[0]),Y=quad.map(p=>p[1]);
    const l=Math.min(...X),top=Math.min(...Y),w=Math.max(...X)-l,h=Math.max(...Y)-top;
    const a1=x1-x2,a2=x3-x2,a3=x0-x1+x2-x3;
    const b1=y1-y2,b2=y3-y2,b3=y0-y1+y2-y3;
    const det=a1*b2-a2*b1;
    const g=(a3*b2-a2*b3)/det,k=(a1*b3-a3*b1)/det;
    const a=(x1-x0)*(1+g),b=(x3-x0)*(1+k),d=(y1-y0)*(1+g),e=(y3-y0)*(1+k);
    const z0=a*e-b*d,zX=k*d-g*e,zY=g*b-k*a;
    const sw=sheet.width,sh=sheet.height;
    const ink=sheet.getContext('2d').getImageData(0,0,sw,sh).data;
    const output=ctx.getImageData(l,top,w,h),out=output.data;
    for(let j=0,at=0;j<h;j++){
      for(let i=0;i<w;i++,at+=4){
        let r=0,green=0,blue=0,alpha=0;
        for(let q=0;q<4;q++){
          const x=l+i-x0+.25+.5*(q&1),y=top+j-y0+.25+.5*(q>>1);
          const z=z0+x*zX+y*zY,u=(x*e-b*y)/z,v=(a*y-d*x)/z;
          if(u<0||v<0||u>=1||v>=1)continue;
          const src=((v*sh|0)*sw+(u*sw|0))*4;
          const op=ink[src+3]/1020;
          r+=ink[src]*op;green+=ink[src+1]*op;blue+=ink[src+2]*op;alpha+=op;
        }
        if(alpha){
          out[at]=out[at]*(1-alpha)+r;
          out[at+1]=out[at+1]*(1-alpha)+green;
          out[at+2]=out[at+2]*(1-alpha)+blue;
        }
      }
    }
    ctx.putImageData(output,l,top);
  }
  // Clockwise from the top left, in native panorama pixels. The two chalk
  // layers are transparent, so the restored green surfaces and grid show through.
  const panels={
    '9/4':{
      left:[[930,656],[1282,646],[1282,1109],[930,1096]],
      tv:[[1329,672],[1955,668],[1958,987],[1330,993]],
      right:[[2072,649],[2417,664],[2416,1085],[2075,1103]]
    },
    '9/6':{
      left:[[5166,654],[5506,648],[5504,1103],[5164,1092]],
      tv:[[5568,704],[6147,705],[6149,1007],[5568,1016]],
      right:[[6228,654],[6545,664],[6544,1066],[6228,1088]]
    }
  };
  window.paintUnitFive=function(surface,room,frame){
    const panel=panels[room],four=room==='9/4';
    projectSheet(surface,blackboard(four,true),panel.left);
    projectSheet(surface,blackboard(four,false),panel.right);
    projectSheet(surface,four?bambooSlide(frame):lessonSlide(frame),panel.tv);
  };
})();
