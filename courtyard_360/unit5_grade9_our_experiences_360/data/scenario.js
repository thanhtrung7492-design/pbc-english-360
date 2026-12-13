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
  "roleNext": "Đến bức tường trải nghiệm",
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
      "question": "Have you ever _____ to an English club meeting?",
      "answers": [
        "been",
        "be"
      ],
      "correct": 0,
      "hint": "Dùng Have you ever + quá khứ phân từ để hỏi về trải nghiệm tính đến hiện tại.",
      "good": [
        "Bạn đang hỏi về trải nghiệm sinh hoạt câu lạc bộ tiếng Anh.",
        "Been là quá khứ phân từ của be.",
        "Nếu bạn trả lời “Yes, I have”, hãy hỏi tiếp “When did you go?”"
      ],
      "retry": [
        "Câu này hỏi về một trải nghiệm.",
        "Sau Have you ever, dùng been thay cho be.",
        "Sau đó, hỏi về một lần tham gia cụ thể."
      ]
    },
    {
      "question": "Yesterday, I _____ in the fashion show.",
      "answers": [
        "have taken part",
        "took part"
      ],
      "correct": 1,
      "hint": "Yesterday chỉ một thời điểm đã qua. Hãy dùng thì quá khứ đơn.",
      "good": [
        "Bạn đang kể về buổi trình diễn thời trang hôm qua.",
        "Took part là dạng quá khứ đơn của take part.",
        "Có thể hỏi tiếp “What did you wear?”"
      ],
      "retry": [
        "Sự việc đã diễn ra hôm qua.",
        "Dùng took part với yesterday.",
        "Hãy kể thêm về trang phục hoặc cảm xúc khi lên sân khấu."
      ]
    }
  ],
  "role": {
    "time": "2–3 phút + 30 giây",
    "heading": "Xin lỗi, khắc phục và phỏng vấn",
    "instruction": "Chọn 2 hoặc 3 phút. Mở đầu bằng lời xin lỗi vì quên ảnh và một hành động khắc phục. Sau đó hỏi đáp về một thẻ trải nghiệm. Hết giờ, dùng 30 giây để sửa một câu và nói lại.",
    "model": "I’m really sorry I forgot the photos. I’ll add the digital copies now. — That’s okay. Have you ever taken part in a fashion show? — Yes, I have. — When did you take part? — On Vietnamese Culture Day. I wore a traditional outfit and felt proud.",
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
        "name": "Phỏng vấn cơ bản · Xin lỗi, khắc phục + 3 thông tin",
        "text": "Nói lời xin lỗi và đưa ra cách khắc phục. Khi kể trải nghiệm, nêu đủ (1) trải nghiệm gì, (2) khi nào, (3) cảm xúc.",
        "en": "I’m really sorry I forgot the photos. I’ll add the digital copies now. I went to an English club meeting last week. I felt more confident."
      },
      {
        "name": "Mở rộng cuộc phỏng vấn · 5 thông tin tổng cộng",
        "text": "Giữ 3 thông tin cốt lõi và thêm (4) địa điểm, (5) điều học được. Hai mục thêm là tự chọn.",
        "en": "We met at school. I learned how to introduce a friend in English."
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
      "name": "School English Club",
      "text": "I went to a meeting last week. I spoke English with a partner and felt more confident.",
      "ever": "Have you ever been to an English club meeting?",
      "when": "What did you talk about? How did you feel?"
    },
    {
      "name": "Vietnamese Culture Day Fashion Show",
      "text": "I took part in our school’s fashion show on Vietnamese Culture Day. I wore a traditional outfit and felt proud.",
      "ever": "Have you ever taken part in a fashion show?",
      "when": "What did you wear? How did you feel on stage?"
    },
    {
      "name": "Our School Folk Culture Festival",
      "text": "I took part in our school’s folk culture festival last month. I played a folk game and felt excited.",
      "ever": "Have you ever taken part in a folk culture festival?",
      "when": "Which game did you play? How did you feel?"
    }
  ]
};
