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
    const name='9/'+classNo, centre=(left+right)/(2*w), start=[centre,(top+bottom)/(2*h)];
    const row=(bottom+.57*(h-bottom))/h, spread=.135;
    const file='../../assets/v6_6/Lop_9-'+classNo+'_panorama_hd_clean.jpg';
    return {projection:'cylinder3d',room:name,file,slide:'unit5-9-'+classNo+'.png',
      title:'Lớp '+name+' · Our Experiences',
      alt:'Toàn cảnh phòng học lớp '+name+', Trường THCS Phan Bội Châu.',
      arcDeg:180,start,phoneStart:start,
      points:{apology:[centre-spread,row],wall:[centre,row],desk:[centre+spread,row]},
      board:[[left,top],[right,top],[right,bottom],[left,bottom]]};
  }
  return {lesson:room(4,8192,1946,918,634,2429,1117),annex:room(6,8192,1842,5140,636,6556,1111)};
}
