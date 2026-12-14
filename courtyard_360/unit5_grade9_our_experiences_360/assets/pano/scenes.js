window.__PANORAMAS__ = {
  "campus": {
    "projection": "cylinder3d",
    "file": "../unit5_grade7_food_and_drink_360/assets/images/San_truong_1_clean.jpg",
    "title": "Sân trường · Dãy nhà chính",
    "alt": "Dãy nhà vòm hồng cam, cột cờ và dãy phòng học Trường THCS Phan Bội Châu.",
    "arcDeg": 200,
    "start": [
      0.281,
      0.51
    ],
    "tourFrom": [
      0.233,
      0.503
    ],
    "minWidth": 1,
    "points": {
      "entry": [
        0.339,
        0.535
      ]
    },
    "phoneStart": [
      0.304,
      0.515
    ]
  },
  ...gradeNineRooms()

};

// Board corners in the native photographs. Keep these coordinates in source pixels.
function gradeNineRooms() {
  function room(classNo,w,h,left,top,right,bottom) {
    const name='9/'+classNo, centre=(left+right)/(2*w);
    // Partial cylindrical sweeps, estimated from opposite walls. The two
    // edges are different views. Foot contacts are measured in source pixels.
    const four=classNo===4, arcDeg=four?260:270;
    const start=[(four?1550:5720)/w,.5];
    const at=(x,y)=>[x/w,y/h];
    const points=four
      ? {apology:at(863,1376),wall:at(1615,1493),desk:at(2489,1356)}
      : {apology:at(5046,1368),wall:at(5680,1506),desk:at(6578,1337)};
    const file='../../assets/v6_6/Lop_9-'+classNo+'_panorama_hd_clean.jpg';
    return {projection:'cylinder3d',room:name,file,slide:four?'dance-9-4.jpg':'unit5-9-6.png',
      title:'Lớp '+name+' · Our Experiences',
      alt:'Toàn cảnh phòng học lớp '+name+', Trường THCS Phan Bội Châu.',
      arcDeg,start,phoneStart:[centre,.5],points,
      board:[[left,top],[right,top],[right,bottom],[left,bottom]]};
  }
  return {lesson:room(4,8192,1946,918,634,2429,1117),annex:room(6,8192,1842,5140,636,6556,1111)};
}
