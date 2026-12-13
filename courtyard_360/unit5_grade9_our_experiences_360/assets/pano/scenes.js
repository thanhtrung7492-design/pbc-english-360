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
        0.3339844,
        0.7309753
      ]
    },
    "phoneStart": [
      0.2945,
      0.515
    ]
  },
  ...gradeNineRooms()

};

// Pixel bounds in the clean exports, after trimming the white rows from 9/6.
function gradeNineRooms() {
  function room(classNo,w,h,left,top,right,bottom) {
    const name='9/'+classNo, centre=(left+right)/(2*w), start=[centre,(top+bottom)/(2*h)];
    const row=(bottom+.57*(h-bottom))/h, spread=.135;
    const source='../../assets/v6_5/room-9-'+classNo;
    return {projection:'cylinder3d',room:name,file:source+'-clean.webp',detail:source+'-detail.webp',
      title:'Lớp '+name+' · Our Experiences',
      alt:'Toàn cảnh phòng học lớp '+name+', Trường THCS Phan Bội Châu.',
      arcDeg:180,start,phoneStart:start,
      points:{apology:[centre-spread,row],wall:[centre,row],desk:[centre+spread,row]},
      board:[[left,top],[right,top],[right,bottom],[left,bottom]]};
  }
  return {lesson:room(4,2171,724,220,275,668,418),annex:room(6,2172,519,1375,184,1836,327)};
}
