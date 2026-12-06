window.__SCENARIO__ = {
  "title": "Our Experiences",
  "grade": 9,
  "videoId": "apology",
  "wallId": "wall",
  "roleId": "desk",
  "sceneName": "School Memory Gallery",
  "stops": [
    {
      "id": "apology",
      "name": "Apology Corner",
      "icon": "talk",
      "kind": "Nghe & ứng xử",
      "yaw": -31,
      "pitch": -7
    },
    {
      "id": "wall",
      "name": "Experience Wall",
      "icon": "book",
      "kind": "Kể trải nghiệm",
      "yaw": 1,
      "pitch": 3
    },
    {
      "id": "desk",
      "name": "Interview & Self-Check Desk",
      "icon": "menu",
      "kind": "Phỏng vấn cặp hoặc nhóm ba",
      "yaw": 33,
      "pitch": -7
    }
  ],
  "wallPrompt": "Đọc thẻ trải nghiệm và chọn từ hoặc cụm từ để hoàn thành câu.",
  "wallLabel": "EXPERIENCE WALL",
  "wallNext": "Sang bàn phỏng vấn",
  "roleNext": "Đến Góc trải nghiệm",
  "videoPrompt": "Mười phút nữa nhóm sẽ thuyết trình. Bạn đã để quên ảnh in ở nhà. Hãy nghe hoặc đọc hội thoại rồi chọn lời đáp của bạn.",
  "videoLabel": "Quên ảnh thuyết trình",
  "continueLabel": "Chọn lời hồi đáp →",
  "posterAlt": "Phòng học tại Trường THCS Phan Bội Châu",
  "offlineText": "Nhóm cần ảnh cho bài thuyết trình. Hãy đọc lời thoại, xin lỗi và đề xuất cách lấy ảnh kịp lúc.",
  "stall": {
    "question": "Bạn là người quên ảnh. Cách đáp nào giúp nhóm tiếp tục chuẩn bị trong mười phút còn lại?",
    "choices": [
      {
        "en": "I'm really sorry I forgot the photos. I have digital copies on my phone. I'll put them on the slides now.",
        "ok": true,
        "fb": [
          "Bạn nhận lỗi và cho nhóm biết mình có ảnh lưu trong điện thoại.",
          "I’m really sorry I forgot … nêu rõ lý do xin lỗi. I’ll put … now cho biết bạn sẽ làm gì ngay lúc này.",
          "Nhóm có thể dùng bản ảnh số để thuyết trình đúng giờ. Bạn cùng nhóm có thể đáp “That’s okay.” hoặc “No problem.”"
        ]
      },
      {
        "en": "I'm really sorry I forgot the photos. I'll bring them to school tomorrow.",
        "ok": false,
        "fb": [
          "Bạn xin lỗi và hứa ngày mai sẽ mang ảnh đến.",
          "I’m really sorry I forgot … diễn đạt lời xin lỗi về một việc đã xảy ra. I’ll bring … là lời hứa.",
          "Nhóm chỉ còn mười phút. Hãy đề xuất cách lấy ảnh ngay, chẳng hạn như dùng bản lưu trên điện thoại."
        ]
      },
      {
        "en": "It's not my fault. You didn't remind me.",
        "ok": false,
        "fb": [
          "Bạn phủ nhận trách nhiệm và cho rằng người kia lẽ ra phải nhắc mình.",
          "Cả hai câu đều đúng ngữ pháp. Didn’t đi với động từ nguyên mẫu remind.",
          "Đổ lỗi cho bạn không giúp nhóm có ảnh. Hãy nhận lỗi rồi đề xuất dùng bản ảnh số."
        ]
      }
    ]
  },
  "menu": [
    {
      "question": "Have you ever _____ an English summer course?",
      "answers": [
        "attended",
        "attend"
      ],
      "correct": 0,
      "hint": "Have you ever + quá khứ phân từ dùng để hỏi về trải nghiệm tính đến hiện tại.",
      "good": [
        "Bạn hỏi bạn mình đã từng học khóa hè tiếng Anh chưa.",
        "Attended là quá khứ phân từ của attend.",
        "Nếu bạn đáp Yes, tiếp tục với When did you attend it?"
      ],
      "retry": [
        "Đây là câu hỏi về trải nghiệm.",
        "Sau Have you ever dùng quá khứ phân từ attended.",
        "Hỏi tiếp về lần cụ thể sau khi bạn trả lời."
      ]
    },
    {
      "question": "Yesterday, I _____ the course.",
      "answers": [
        "have attended",
        "attended"
      ],
      "correct": 1,
      "hint": "Yesterday là mốc đã kết thúc. Hãy dùng Past Simple.",
      "good": [
        "Bạn kể việc tham gia khóa học hôm qua.",
        "Yesterday, I attended the course dùng Past Simple.",
        "Có thể hỏi tiếp How did you feel?"
      ],
      "retry": [
        "Câu nói về sự việc ngày hôm qua.",
        "Yesterday đi với Past Simple: attended.",
        "Hỏi thêm về địa điểm hoặc cảm xúc khi kể một lần cụ thể."
      ]
    }
  ],
  "role": {
    "time": "2–3 phút + 30 giây",
    "heading": "Xin lỗi, khắc phục và phỏng vấn",
    "instruction": "Chọn 2 hoặc 3 phút. Mở đầu bằng lời xin lỗi vì quên ảnh và một hành động khắc phục. Sau đó hỏi đáp về một thẻ trải nghiệm. Hết giờ, dùng 30 giây để sửa một câu và nói lại.",
    "model": "I’m really sorry I forgot the photos. I’ll add the digital copies now. — That’s okay. Have you ever been camping? — Yes, I have. — When did you go? — I went last spring.",
    "roles": [
      {
        "name": "Interviewee",
        "text": "Xin lỗi vì quên ảnh, đề xuất cách đưa ảnh vào bài. Kể một trải nghiệm với thời điểm và cảm xúc. Có thể dùng tình huống giả định."
      },
      {
        "name": "Interviewer",
        "text": "Đáp lại lời xin lỗi, rồi hỏi “Have you ever …?”. Nếu bạn trả lời “Yes, I have.”, hãy dùng thì quá khứ đơn để hỏi thêm về lần đó."
      },
      {
        "name": "Observer",
        "text": "Nghe hai bạn, ghi hai điểm làm tốt và một câu có thể sửa. Cùng đọc lại câu đã sửa rồi luân phiên đổi vai."
      }
    ],
    "cards": [
      {
        "name": "Bắt buộc · Xin lỗi, khắc phục + 3 thông tin",
        "text": "Nói lời xin lỗi và đưa ra cách khắc phục. Khi kể trải nghiệm, nêu đủ (1) trải nghiệm gì, (2) khi nào, (3) cảm xúc.",
        "en": "I’m really sorry I forgot the photos. I’ll add the digital copies now. I went camping last spring. I felt proud."
      },
      {
        "name": "Mở rộng · 5 thông tin tổng cộng",
        "text": "Giữ 3 thông tin cốt lõi và thêm (4) địa điểm, (5) điều học được. Hai mục thêm là tự chọn.",
        "en": "We camped near a lake. I learned how to put up a tent."
      }
    ],
    "checks": [
      "Tôi xin lỗi về việc quên ảnh.",
      "Tôi đề xuất một hành động khắc phục cụ thể.",
      "Tôi đã kể lại việc mình trải qua.",
      "Tôi nêu thời điểm.",
      "Tôi diễn tả cảm xúc."
    ],
    "extra": [
      "Tôi nói thêm địa điểm.",
      "Tôi nói thêm điều mình học được."
    ]
  },
  "video": {
    "src": "assets/video/dialogue.mp4",
    "poster": "assets/images/Lop_hoc_1_clean.jpg",
    "cues": [
      {
        "start": 0,
        "end": 5,
        "who": "Partner",
        "en": "Have you brought the photos for our presentation?",
        "vi": "Bạn đã mang ảnh cho bài thuyết trình của nhóm chưa?"
      },
      {
        "start": 5,
        "end": 10,
        "who": "You",
        "en": "Oh no! The printed photos are still at home.",
        "vi": "Ôi không! Mình để ảnh đã in ở nhà rồi."
      },
      {
        "start": 10,
        "end": 15,
        "who": "Partner",
        "en": "We present in ten minutes. What can we do?",
        "vi": "Mười phút nữa nhóm mình thuyết trình. Bây giờ mình làm gì được?"
      }
    ],
    "label": "Quên ảnh thuyết trình",
    "continueLabel": "Chọn lời hồi đáp →",
    "posterAlt": "Phòng học tại Trường THCS Phan Bội Châu",
    "offlineText": "Nhóm cần ảnh cho bài thuyết trình. Hãy đọc lời thoại, xin lỗi và đề xuất cách lấy ảnh kịp lúc."
  },
  "panorama": {
    "file": "assets/images/Lop_hoc_1_clean.jpg"
  },
  "stories": [
    {
      "name": "English Summer Course",
      "text": "I attended an English summer course last July. I felt more confident after my first talk in class.",
      "ever": "Have you ever attended an English summer course?",
      "when": "When did you attend it? How did you feel after your first talk in class?"
    },
    {
      "name": "Camping Trip",
      "text": "I went camping with my class last spring. We put up a tent and I felt proud.",
      "ever": "Have you ever been on a camping trip?",
      "when": "Where did you camp? What did you do there?"
    },
    {
      "name": "Our School Folk Culture Festival",
      "text": "I took part in our school’s folk culture festival last month. I played a folk game and felt excited.",
      "ever": "Have you ever taken part in a folk culture festival?",
      "when": "Which game did you play? How did you feel?"
    }
  ]
};
