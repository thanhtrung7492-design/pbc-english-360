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

// The two photographs face different walls. Coordinates refer to their original pixels.
function gradeNineRooms() {
  function room(name, file, x, top, bottom, height) {
    const centre = x / 1024;
    const start = [centre, .5];
    return { projection:'cylinder3d', room:name, file:'../../assets/v6_5/'+file,
      title:'Lớp '+name+' · Our Experiences',
      alt:'Toàn cảnh lớp '+name+' với bảng xanh và màn hình Unit 5, Trường THCS Phan Bội Châu.',
      arcDeg:180, start, phoneStart:start,
      points:{apology:[centre-.115,.69],wall:[centre,.70],desk:[centre+.115,.69]},
      board:[[x-92,top],[x+92,top],[x+92,bottom],[x-92,bottom]], height };
  }
  return {
    lesson:room('9/4','Lop_9-4_panorama_polished_web.jpg',209,76,139,241),
    annex:room('9/6','Lop_9-6_panorama_polished_web_v2.jpg',730,80,140,226)
  };
}
