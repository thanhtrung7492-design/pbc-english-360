/* Static, photo-space material layers. All outlines are in original 4096px coordinates.
   A plane is composited once, before the cylindrical camera or the flat fallback sees it. */
(() => {
  'use strict';
  const make=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
  const grain=make(97,83), g=grain.getContext('2d');
  let seed=9001;
  for(let i=0;i<97*83;i++){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    g.fillStyle=(seed&256?'rgba(32,24,19,':'rgba(255,250,230,')+((seed>>>24)/255*.057)+')';
    g.fillRect(i%97,Math.floor(i/97),1,1);
  }
  function prepare(source,room){
    const layer=make(source.naturalWidth,source.naturalHeight), c=layer.getContext('2d');
    c.drawImage(source,0,0);
    if(layer.width!==4096 || layer.height!==(room?883:933))return layer;
    const texture=c.createPattern(grain,'repeat');
    function ramp(x,y,X,Y,...stops){
      const a=c.createLinearGradient(x,y,X,Y);
      stops.forEach((v,i)=>a.addColorStop(i/(stops.length-1),v));return a;
    }
    function plane(d,tint,light,weight=.75){
      const p=new Path2D(d);
      c.fillStyle=tint;c.fill(p);
      if(light){c.fillStyle=light;c.fill(p)}
      c.globalAlpha=weight;c.fillStyle=texture;c.fill(p);c.globalAlpha=1;
    }
    function line(d,col,w=1){
      c.lineWidth=w;c.strokeStyle=col;c.stroke(new Path2D(d));
    }
    function sample(d,dx,dy,opacity=1){
      c.save();const path=new Path2D(d);c.clip(path);c.globalAlpha=opacity;
      c.drawImage(source,dx,dy);c.restore();
    }
    function spot(x,y,r,dx,dy){
      const stamp=make(2*r,2*r),ctx=stamp.getContext('2d');
      ctx.drawImage(source,x-r+dx,y-r+dy,2*r,2*r,0,0,2*r,2*r);
      const fall=ctx.createRadialGradient(r,r,r*.42,r,r,r);
      fall.addColorStop(0,'#000');fall.addColorStop(1,'#0000');
      ctx.globalCompositeOperation='destination-in';ctx.fillStyle=fall;ctx.fillRect(0,0,2*r,2*r);
      c.drawImage(stamp,x-r,y-r);
    }
    if(!room){
      // Capstones, underside and fascia are independent planes. Keep blue handrails and relief slots.
      plane('M113 388L186 400L191 419L112 404Z',ramp(112,389,191,406,'#b5a271','#ae9864','#90784f'),ramp(111,388,109,404,'#44332259','#f5edbe03'));
      plane('M266 416L337 428L328 445L274 434Z',ramp(265,417,329,428,'#7e5b42','#a87854','#b68561'));
      plane('M400 441L474 458L472 473L398 455Z',ramp(399,441,469,458,'#9d7253','#c0926b','#b28263'));
      sample('M406 439L416 442L415 458L409 462Z',0,0);
      plane('M470 458L509 451L510 464L470 473Z',ramp(473,460,507,455,'#b7936b','#d8b38b'));
      plane('M509 451L575 466L574 480L509 464Z',ramp(510,459,574,471,'#c49b73','#cb9b7b','#b6846d'));
      plane('M469 473L510 464L568 479L557 493L484 482Z',ramp(510,465,507,489,'#896e52','#725a44','#63533f'));
      line('M399 441L474 458L509 451L574 466','#544635',1.6);
      line('M470 473L509 464L574 480','#58432e',1.4);
      // Left landing, including the return into the shadow of the stairwell.
      plane('M424 541L457 544L458 572L423 568Z',ramp(423,546,459,554,'#d7c291','#d0b980','#c6a96d'),ramp(424,541,422,557,'#6a4d2288','#ffeda400'));
      plane('M457 544L504 538L504 565L458 572Z',ramp(457,554,504,552,'#c6aa73','#d6bb82','#d4bc86'),ramp(477,541,479,554,'#674b2d73','#fff4c600'));
      plane('M504 538L571 549L570 576L504 565Z',ramp(505,548,570,560,'#d7ba83','#d5be8c','#dfcda2'),ramp(524,541,521,554,'#7b502a66','#f4d9a600'));
      line('M424 540L457 544L504 537L571 548','#9b794b',2.1);
      line('M424 539L457 543L504 536L571 547','#d0b588',1.15);
      line('M457.5 544L458 571M504 538L504 565','#fbe4b553',1.1);
      plane('M426 572L457 575L457 592L421 588Z',ramp(428,579,456,584,'#bd916a','#aa825c'));
      plane('M457 575L504 568L504 589L457 592Z',ramp(458,578,504,577,'#ab815c','#c39870','#c89b74'));
      plane('M504 568L569 579L568 597L504 589Z',ramp(504,580,569,586,'#cb9f78','#c99a73','#c39873'));
      line('M426 571.5L457 574L504 567L569 578','#523e2f',1.8);
      line('M424 588L457 592L504 589L568 597','#493625a0',1.5);
      // Right landing. Do not cover the basketball frame or the two tree trunks.
      plane('M1713 460L1776 441L1775 459L1714 474Z',ramp(1716,463,1771,449,'#d4ad89','#ceaa86','#bf9574'));
      plane('M1775 441L1813 450L1817 468L1775 459Z',ramp(1776,453,1815,459,'#c69a72','#ad8661'));
      line('M1714 474L1775 459L1815 468','#795437',1.6);
      const top='M1840 451L1908 436L1908 448L1844 463Z M1931 432L1948 429L1946 442L1931 445Z M1976 424L2038 414L2044 427L1974 439Z M2066 409L2117 400L2117 414L2069 421Z M2139 397L2172 393L2172 410L2140 413Z';
      plane(top,ramp(1841,447,2172,396,'#b59573','#a58462','#c0a181','#caa884'));
      line('M1843 451L1908 436M1975 424L2038 414M2066 409L2117 400M2139 397L2172 393','#604d3d',1.3);
      plane('M1870 458L1908 450L1908 468L1866 476Z M1931 446L1946 443L1945 458L1931 463Z M2064 423L2116 414L2116 431L2069 438Z M2140 413L2170 410L2169 437L2140 441Z',ramp(1872,454,2164,417,'#836c55','#887259','#a0876c'));
      plane('M2189 409L2252 470L2251 483L2187 421Z',ramp(2190,411,2246,476,'#a68769','#c7a380','#b59776'));
      plane('M2187 420L2250 482L2211 477L2185 450Z',ramp(2190,421,2211,476,'#91765a','#aa9273','#af997d'));
      plane('M1716 546L1781 535L1781 561L1741 565L1716 566Z',ramp(1717,558,1780,548,'#edddb9','#e4cf9e','#ead9b3'),ramp(1744,541,1746,550,'#82613a66','#fff3d000'));
      plane('M1781 535L1831 540L1831 565L1781 561Z',ramp(1782,550,1830,555,'#e5d0a0','#ebd9ac','#ebdcb6'),ramp(1800,536,1799,545,'#8c704055','#f8eac100'));
      line('M1716 545L1781 534L1831 539','#a68a5d',1.9);
      line('M1716 544L1781 533L1831 538','#efd8ac',1);
      plane('M1744 569L1783 565L1783 583L1741 588L1744 582Z',ramp(1743,579,1781,572,'#cba17d','#d2aa85'));
      plane('M1783 565L1832 569L1832 585L1783 583Z',ramp(1784,573,1832,577,'#ddb790','#d7b08d'));
      line('M1745 568L1783 563L1832 568','#4f392b',1.65);
      line('M1743 587L1783 583L1832 585','#775c45',1);
      plane('M2006 668L2038 664L2038 698L2006 698Z',ramp(2014,668,2017,699,'#dfcfa7','#e4d7b8','#d7c9aa'));
      plane('M2089 650L2116 647L2116 697L2089 698Z',ramp(2092,650,2094,697,'#e6d5aa','#e8d9b8','#e4d3ac'));
      plane('M2928 523L2999 514L2999 527L2928 538Z',ramp(2930,530,2994,521,'#e8d7a4','#f0dfa9','#ebd9a2'));
      line('M2927 537L2999 527','#a68359',1.1);
      // Reconstruct the three low landings behind loose chairs. Retain permanent benches and displays.
      function patch(x,y,w,h,X,Y,W,H) {c.drawImage(source,x,y,w,h,X,Y,W,H)}
      // Preserve the lower rails of the doors and allow the columns to meet the actual stair nosing.
      patch(528,676,28,12,528,688,28,17);
      patch(556,651,10,31,555,682,11,24);
      patch(566,675,24,17,566,692,24,14);
      patch(592,680,16,12,589,692,18,16);
      plane('M528 704L552 705L562 707L577 706L606 709L608 716L526 712Z',ramp(570,705,568,716,'#362c1b','#64533d'));
      c.save();c.translate(524,709);c.transform(1,.09,0,1,0,0);
      patch(470,702,54,9,0,0,81,7);patch(501,715,26,4,0,7,81,4);c.restore();
      line('M520 716L607 724','#3c3027',2);
      line('M520 718L607 726','#d7bd9a',1.15);
      patch(1440,691,15,10,1440,701,15,22);
      patch(1455,686,41,13,1455,699,41,22);
      patch(1496,681,40,15,1496,696,40,24);
      line('M1455 700L1455 719L1491 717L1491 690','#85513e9c',1.1);
      c.save();c.translate(1437,721);c.transform(1,-.079,0,1,0,0);
      // Continue the polished lip, vertical granite, then stone paving at the real step pitch.
      c.save(); c.transform(1,.038,0,1,0,0);
      patch(1360,725,62,29,0,-1,102,29);c.restore();
      c.fillStyle=ramp(0,0,101,0,'#35251945','#2b251214','#f0e7cd10','#e8ddc951');
      c.fillRect(0,0,101,27);
      line('M0 7L101 7','#e5dfd060',.8);line('M0 17L101 17','#332f2742',1);
      line('M18 18L20 29M64 18L68 29','#5c50442e',1);
      c.restore();
      patch(1679,660,66,20,1679,680,66,26);
      c.save();c.translate(1679,706);c.transform(1,-.085,0,1,0,0);
      patch(1750,691,41,17,0,0,67,20);c.restore();
      for(let i=0;i<12;i++){
        c.globalAlpha=.93-i*.075;c.drawImage(source,1747+i*.5,699,1,18,1746-i,699+i*.1,1,19);
      }
      c.globalAlpha=1;
      line('M1679 725L1746 719','#775b43',1.5);
      // Blend the exposed edges of the stone into the tread either side.
      for(let i=0;i<9;i++){
        c.globalAlpha=(1-i/9)*.92;
        c.drawImage(source,1436-i,722,1,28,1437+i,722,1,28);
        c.drawImage(source,1539+i*.54,714,1,27,1538-i,714,1,27);
      }
      c.globalAlpha=1;
      // Extend the tread in shadow below the cabinet rather than flattening its seams.
      sample('M524 719L604 728L606 732L523 723Z',-8,0,.52);
      // Softly even the chipped top rail of the curved central facade away from the pole.
      plane('M887 269Q993 251 1119 252L1119 265Q992 266 891 281Z',ramp(890,273,1117,255,'#da9780','#df9983','#e39c84'),null,.94);
      plane('M1131 252Q1270 250 1445 269L1447 281Q1273 264 1131 265Z',ramp(1132,255,1444,274,'#e2a18c','#e5a58f','#e3a18a'),null,.94);
    }else{
      // Along the window wall each pier has a different exposure. Edges follow the curtains,
      // table tops and chair backs instead of a screen-space blur over the whole photograph.
      const shadow=(x,y,Y,deep='#100c09a0')=>ramp(x,y,x,Y,'#0e111600','#0e111615',deep);
      plane('M0 463L180 464L181 494L152 496L151 528L102 530L102 497L13 500L12 537L0 539Z',ramp(0,488,181,501,'#afbab7','#aeb7b5','#b1bab7'),shadow(69,468,541,'#383a384a'));
      spot(164,389,24,3,45);spot(168,410,14,0,23);
      sample('M430 304L459 305L458 319L430 320Z M473 328L492 328L493 344L473 344Z',-18,6);
      spot(844,295,11,0,18);spot(827,370,35,46,0);spot(813,388,19,43,0);spot(815,357,14,18,-24);
      plane('M780 454L840 449L851 458L846 467L846 498L790 508L786 471L756 473Z M900 450L983 447L996 481L963 478L920 483L918 463L912 463Z',ramp(641,450,994,443,'#b1b9b8','#b4bebe','#a4afaf','#969e9d','#989994'),ramp(834,404,837,509,'#ffffff00','#ffffff06','#24272c2e'));
      plane('M1062 458L1390 500L1404 550L1316 544L1210 597L1202 521L1108 509L1063 526Z',ramp(1060,474,1399,515,'#9b9d9a','#b3b5b3','#b7b9b7','#aaaead'),ramp(1192,475,1180,568,'#ffefe661','#ebeee507','#201c2046'));
      line('M1062 457Q1214 481 1391 499','#ebefeb9c',1.5);
      plane('M1470 373L1569 371L1569 575L1532 574L1487 659L1474 659L1478 613Z',ramp(1475,435,1569,435,'#868681','#afb0aa','#b4b4ae','#acb0ae'),shadow(1534,361,650,'#18212177'));
      plane('M1570 377L1639 377L1639 576L1570 575Z',ramp(1570,418,1639,417,'#b8b8b3','#bdbcb7','#b3b3ae'),shadow(1583,326,582,'#4f544f3e'));
      plane('M1641 364L1770 368L1784 492L1804 523L1812 562L1817 657L1695 656L1691 558L1686 559L1675 578L1641 577Z',ramp(1640,408,1784,404,'#989e9c','#a9b0ae','#adb4b0','#a9aca9'),shadow(1738,348,657,'#17211e85'));
      line('M1569 335L1569 574M1640 316L1640 576','#91949177',1.25);
      plane('M1788 505Q1970 509 2193 482L2188 570L2131 546L2020 557L2019 602L1967 558L1937 556L1812 563L1816 653L1813 640L1805 555Z',ramp(1790,513,2194,508,'#949c9c','#b3afab','#b5b1aa','#afb1af','#969e9e'),ramp(1957,499,1961,593,'#ffe5ce4c','#efe4dc02','#18191a75'));
      line('M1791 505Q1970 509 2193 482','#fbf9efb5',1.4);
      // Pale blue wall beside the lectern, the lower return, and the jamb across the door.
      spot(2539,243,12,0,-19);spot(2543,265,11,0,20);
      spot(2636,372,19,0,-28);spot(2675,550,21,-28,0);
      spot(3670,445,24,0,-43);
      plane('M3991 470L4096 460V653L4081 665L4059 658L4022 670L4027 578L3987 560Z',ramp(3996,508,4095,511,'#a8aba4','#acb3b2','#a7acad'),shadow(4061,474,673,'#20282b70'));
      // Local contact shadows behind furniture. Feather the upper joins back to the original plaster.
      function feather(x,y,w,h){
        c.save();
        for(let j=0;j<h;j++){c.globalAlpha=(1-j/h)**1.4;c.drawImage(source,x,y+j,w,1,x,y+j,w,1)}
        c.restore();
      }
      feather(0,465,184,33);feather(638,449,345,22);feather(1470,360,312,86);
      // Local unmarked plaster softens the return by the bookshelf.
      spot(696,510,26,-44,-14);spot(812,460,21,2,-36);spot(951,455,14,3,-31);
      feather(3991,463,104,60);
      for(let j=0;j<36;j++){
        c.globalAlpha=(1-j/36)**1.8;
        c.drawImage(source,1470,659-j,35,1,1470,659-j,35,1);
        c.drawImage(source,1692,656-j,131,1,1692,656-j,131,1);
        c.drawImage(source,640,533-j,81,1,640,533-j,81,1);
      }
      c.globalAlpha=1;
      for(const [x,y,rx,ry,o] of [[1572,582,80,24,.19],[1686,581,20,46,.24],[1807,630,41,114,.17],[1990,566,56,24,.17],[1224,577,35,67,.13],[716,538,18,58,.18],[838,497,25,50,.14],[968,478,37,13,.2],[2160,545,52,12,.13]]){
        c.save();c.translate(x,y);c.scale(rx,ry);const f=c.createRadialGradient(0,0,0,0,0,1);
        f.addColorStop(0,'rgba(42,30,18,'+o+')');f.addColorStop(1,'#27160500');c.fillStyle=f;c.fillRect(-1,-1,2,2);c.restore();
      }
    }
    return layer;
  }
  window.SchoolSurfaces=Object.freeze({prepare});
})();
