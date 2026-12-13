window.__SCENARIO__ = {
  "title": "Food and Drink",
  "grade": 7,
  "videoId": "stall",
  "wallId": "menu",
  "roleId": "role",
  "sceneName": "School Food Fair",
  "budget": 50000,
  "prices": [
    [
      "Roast chicken",
      40000,
      false
    ],
    [
      "Beef noodle soup",
      35000,
      true
    ],
    [
      "Fried rice",
      30000,
      true
    ],
    [
      "Spring rolls",
      25000,
      true
    ],
    [
      "Mineral water",
      10000,
      true
    ],
    [
      "Orange juice",
      15000,
      true
    ],
    [
      "Lemonade",
      20000,
      true
    ]
  ],
  "wallPrompt": "Chọn cụm từ phù hợp để hoàn thành câu hỏi.",
  "wallLabel": "GỌI MÓN",
  "wallNext": "Đến Quầy gọi món",
  "roleNext": "Đến Góc đóng vai",
  "videoPrompt": "Hãy nghe hoặc đọc hội thoại ở nhà hàng. Sau đó, tại hội chợ trường, bạn có 50.000 đồng để gọi một món ăn và một đồ uống. Quầy đã hết gà quay.",
  "videoLabel": "Hội thoại tại quầy ẩm thực",
  "continueLabel": "Tiếp tục chọn món →",
  "posterAlt": "Phòng học tại Trường THCS Phan Bội Châu",
  "offlineText": "Quầy đã hết gà quay. Hãy dùng bảng giá để gọi một món ăn và một đồ uống trong 50.000đ.",
  "stall": {
    "question": "Bạn có 50.000đ để gọi một món ăn và một đồ uống còn hàng. Lời gọi món nào rõ ràng, lịch sự và phù hợp với ngân sách?",
    "choices": [
      {
        "en": "Could I have a bowl of beef noodle soup and a glass of orange juice, please?",
        "ok": true,
        "fb": [
          "Bạn chọn một bát phở bò và một ly nước cam, cả hai đều còn hàng.",
          "A bowl of beef noodle soup và a glass of orange juice nêu rõ khẩu phần. Dùng “Could I have …, please?” để gọi món lịch sự.",
          "35.000đ + 15.000đ = 50.000đ. Bạn dùng vừa hết ngân sách."
        ]
      },
      {
        "en": "Could I have a bowl of beef noodle soup and two bottles of mineral water, please?",
        "ok": false,
        "fb": [
          "Bạn gọi một bát phở bò và hai chai nước khoáng.",
          "Two bottles of mineral water là hai chai nước khoáng. Dùng How many để hỏi số chai và How much để hỏi giá.",
          "35.000 + 2 × 10.000 = 55.000 đồng. Nếu chỉ gọi một chai thì tổng tiền là 45.000 đồng."
        ]
      },
      {
        "en": "Could I have a portion of roast chicken and a bottle of mineral water, please?",
        "ok": false,
        "fb": [
          "Bạn gọi gà quay và nước khoáng.",
          "Could I have …, please? là cách gọi món lịch sự.",
          "Tổng tiền là 50.000 đồng, nhưng quầy đã hết gà quay. Hãy chọn một món còn bán."
        ]
      }
    ]
  },
  "role": {
    "time": "2 phút + 30 giây",
    "heading": "Một lượt mua, một lượt bán",
    "instruction": "Đóng vai trong 1 phút, sau đó đổi vai thêm 1 phút. Dùng bảng giá của quầy và chọn một trong hai thẻ tình huống giả định bên dưới. Sau 2 phút, dùng 30 giây để sửa cách gọi đơn vị hoặc cách hỏi giá và nói lại.",
    "model": "How much is a bowl of beef noodle soup? — It’s thirty-five thousand dong. How many bottles of water would you like? — One, please.",
    "roles": [
      {
        "name": "A · Customer",
        "text": "Bạn có 50.000đ. Khi quầy hết gà quay, hãy gọi một món ăn và một đồ uống còn hàng, hỏi tổng tiền và cảm ơn."
      },
      {
        "name": "B · Waiter",
        "text": "Báo hết gà quay, giới thiệu món còn hàng và báo giá theo thực đơn. Nếu khách hỏi thành phần, hãy đề nghị kiểm tra với người phụ trách quầy."
      }
    ],
    "cards": [
      {
        "name": "Sở thích cá nhân · Preference",
        "text": "Nhân vật thích cơm hơn phở. Hãy nói món mình thích.",
        "en": "I prefer fried rice. Could I have a portion, please?"
      },
      {
        "name": "Dị ứng thực phẩm · Food allergy",
        "text": "Nhân vật trong thẻ bị dị ứng lạc. Hãy nói rõ dị ứng và hỏi về thành phần. Người bán chưa chắc thì trả lời rằng sẽ kiểm tra. Chỉ dùng thông tin giả định của thẻ.",
        "en": "I’m allergic to peanuts. Does this dish contain peanuts? — Let me check with the cook."
      }
    ],
    "checks": [
      "Tôi gọi được một món ăn và một đồ uống còn hàng trong 50.000đ.",
      "Tôi dùng đúng đơn vị như a bowl of hoặc a bottle of.",
      "Tôi dùng đúng lời thoại cho sở thích hoặc dị ứng trong thẻ vai."
    ]
  },
  "stops": [
    {
      "id": "menu",
      "name": "Menu Board",
      "icon": "menu",
      "kind": "Từ vựng & ngữ pháp",
      "yaw": -31,
      "pitch": -7
    },
    {
      "id": "stall",
      "name": "Food Stall",
      "icon": "stall",
      "kind": "Nghe & phản hồi",
      "yaw": 1,
      "pitch": 3
    },
    {
      "id": "role",
      "name": "Role-play Corner",
      "icon": "talk",
      "kind": "Thực hành nói",
      "yaw": 33,
      "pitch": -7
    }
  ],
  "menu": [
    {
      "question": "_____ rice would you like?",
      "answers": [
        "How much",
        "How many"
      ],
      "correct": 0,
      "example": "A bowl of rice, please.",
      "hint": "Rice là danh từ không đếm được. Khi gọi món, bạn có thể dùng a bowl of rice (một bát cơm).",
      "good": [
        "Bạn đang hỏi lượng cơm khách muốn dùng.",
        "How much đi với rice vì rice không đếm được.",
        "Khách có thể đáp “A bowl of rice, please.”"
      ],
      "retry": [
        "Người bán muốn biết lượng cơm.",
        "Rice không đếm được. Hãy thử cụm dùng để hỏi lượng.",
        "Để hỏi số bát, người bán sẽ nói “How many bowls of rice would you like?”"
      ]
    },
    {
      "question": "_____ bottles of water would you like?",
      "answers": [
        "How much",
        "How many"
      ],
      "correct": 1,
      "example": "Two bottles of water, please.",
      "hint": "Water không đếm được, nhưng bottle là đơn vị đếm được. Two bottles of water nghĩa là hai chai nước.",
      "good": [
        "Bạn hỏi khách muốn dùng bao nhiêu chai nước.",
        "How many đi với danh từ đếm được số nhiều bottles.",
        "Bạn có thể gọi hai chai bằng câu “Two bottles of water, please.”"
      ],
      "retry": [
        "Câu này hỏi số chai nước.",
        "Từ cần xét là bottles, danh từ đếm được số nhiều.",
        "“How much water do we need?” phù hợp khi hỏi lượng nước."
      ]
    }
  ],
  "video": {
    "src": "assets/audio/dialogue_restaurant_en_gb.wav",
    "poster": "assets/images/Lop_hoc_1_clean.jpg",
    // Cue boundaries in the six-pupil restaurant recording, in native media seconds.
    "cues": [
      {
        "start": 0.0,
        "end": 5.49,
        "who": "Waiter",
        "en": "Good afternoon. Welcome to our Vietnamese restaurant. What would you like to order today?",
        "vi": "Chào buổi chiều. Chào mừng bạn đến với nhà hàng Việt Nam của chúng tôi. Hôm nay bạn muốn gọi món gì?"
      },
      {
        "start": 5.77,
        "end": 10.539,
        "who": "Customer",
        "en": "Hello, could I have a bowl of beef noodle soup and some spring rolls, please?",
        "vi": "Xin chào, cho mình một bát phở bò và một ít nem rán nhé?"
      },
      {
        "start": 10.819,
        "end": 20.06,
        "who": "Waiter",
        "en": "Certainly. Our beef broth is stewed fresh every morning, and the spring rolls are nice and crispy. Would you like anything to drink?",
        "vi": "Vâng ạ. Nhà hàng ninh nước dùng phở bò mỗi sáng, còn nem rán thì giòn rụm. Bạn có muốn uống gì không?"
      },
      {
        "start": 20.34,
        "end": 24.013,
        "who": "Customer",
        "en": "Yes, please. How much is a glass of fresh lemonade?",
        "vi": "Có chứ. Một ly nước chanh tươi giá bao nhiêu vậy?"
      },
      {
        "start": 24.293,
        "end": 29.854,
        "who": "Waiter",
        "en": "It's twenty thousand dong. Would you like it with a little sugar or lots of ice?",
        "vi": "20.000 đồng một ly ạ. Bạn muốn cho một ít đường hay nhiều đá?"
      },
      {
        "start": 30.134,
        "end": 33.966,
        "who": "Customer",
        "en": "Just a little sugar and a little ice, please. Thank you.",
        "vi": "Cho mình một ít đường và một ít đá thôi nhé. Cảm ơn bạn."
      }
    ],
    "label": "Hội thoại tại quầy ẩm thực",
    "continueLabel": "Tiếp tục chọn món →",
    "posterAlt": "Phòng học tại Trường THCS Phan Bội Châu",
    "offlineText": "Quầy đã hết gà quay. Hãy dùng bảng giá để gọi một món ăn và một đồ uống trong 50.000đ."
  },
  "panorama": {
    "file": "assets/images/Lop_hoc_1_clean.jpg"
  }
};
