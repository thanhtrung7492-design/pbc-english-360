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
      15000,
      true
    ]
  ],
  "wallPrompt": "Chọn cụm từ phù hợp để hoàn thành câu hỏi.",
  "wallLabel": "GỌI MÓN",
  "wallNext": "Sang Food Stall",
  "roleNext": "Sang Role-play Corner",
  "videoPrompt": "Bạn có 50.000đ. Quầy vừa hết một món. Đọc lời thoại hoặc nghe bản thu của giáo viên, rồi chọn cách gọi món.",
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
          "A bowl of beef noodle soup và a glass of orange juice nêu rõ khẩu phần. Could I have …, please? là cách gọi lịch sự.",
          "35.000đ + 15.000đ = 50.000đ. Bạn dùng vừa hết ngân sách."
        ]
      },
      {
        "en": "Give me two waters and many beef soup. How many money?",
        "ok": false,
        "fb": [
          "Bạn muốn gọi nước và phở bò rồi hỏi tổng giá. Ở quán ăn, two waters đôi khi là cách nói tắt thân mật cho hai suất hoặc hai chai nước.",
          "Trong bài này, dùng two bottles of water và a bowl of beef noodle soup để nêu đơn vị. Soup và money là danh từ không đếm được trong các câu này. Hỏi lượng tiền: How much money? Hỏi giá cả đơn: How much are they?",
          "Give me … nghe như ra lệnh. Thử “Could I have a bowl of beef noodle soup and a bottle of water, please? How much are they?” Một bát và một chai hết 45.000đ; nếu gọi hai chai, tổng là 55.000đ."
        ]
      },
      {
        "en": "OK.",
        "ok": false,
        "fb": [
          "Bạn đã nghe thông báo hết món.",
          "OK là một lời đáp ngắn hợp lệ. Dùng I’d like … hoặc Could I have …? để nói tiếp.",
          "Người bán vẫn cần biết bạn chọn món ăn và đồ uống nào."
        ]
      }
    ]
  },
  "role": {
    "time": "2 phút + 30 giây",
    "heading": "Một lượt mua, một lượt bán",
    "instruction": "Đóng vai trong 1 phút, sau đó đổi vai thêm 1 phút. Dùng bảng giá của quầy và chọn một trong hai thẻ tình huống giả định bên dưới. Sau 2 phút, dùng 30 giây để sửa cách gọi đơn vị hoặc cách hỏi giá và nói lại.",
    "model": "“How much is a bowl of beef noodle soup?” · “How many bottles of water would you like?”",
    "roles": [
      {
        "name": "A · Customer",
        "text": "Bạn có 50.000đ. Khi quầy hết gà quay, hãy gọi một món ăn và một đồ uống còn hàng, hỏi tổng tiền và cảm ơn."
      },
      {
        "name": "B · Seller",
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
      "question": "_____ bottles of water do we need?",
      "answers": [
        "How much",
        "How many"
      ],
      "correct": 1,
      "example": "Two bottles of water, please.",
      "hint": "Water không đếm được, nhưng bottle là đơn vị đếm được. Two bottles of water nghĩa là hai chai nước.",
      "good": [
        "Bạn đang hỏi cần bao nhiêu chai nước.",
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
    "cues": [
      {
        "start": 0,
        "end": 5.2,
        "who": "Waiter",
        "en": "Good afternoon. Welcome to our Vietnamese restaurant. What would you like to order today?",
        "vi": "Chào buổi chiều. Chào mừng bạn đến với nhà hàng Việt Nam của chúng tôi. Hôm nay bạn muốn gọi món gì?"
      },
      {
        "start": 5.2,
        "end": 10.6,
        "who": "Customer",
        "en": "Hello, could I have a bowl of beef noodle soup and some spring rolls, please?",
        "vi": "Xin chào, cho mình một bát phở bò và một ít nem rán nhé?"
      },
      {
        "start": 10.6,
        "end": 18.6,
        "who": "Waiter",
        "en": "Certainly. Our beef broth is stewed fresh every morning, and the spring rolls are nice and crispy. Would you like anything to drink?",
        "vi": "Chắc chắn rồi. Nước dùng bò được ninh tươi mỗi sáng, còn nem rán thì giòn rụm. Bạn có muốn gọi thêm đồ uống không?"
      },
      {
        "start": 18.6,
        "end": 22.8,
        "who": "Customer",
        "en": "Yes, please. How much is a glass of fresh lemonade?",
        "vi": "Có chứ. Một ly nước chanh tươi giá bao nhiêu vậy?"
      },
      {
        "start": 22.8,
        "end": 27.6,
        "who": "Waiter",
        "en": "It's 20,000 dong. Would you like it with a little sugar or lots of ice?",
        "vi": "20.000 đồng ạ. Bạn muốn ít đường hay nhiều đá?"
      },
      {
        "start": 27.6,
        "end": 31.8,
        "who": "Customer",
        "en": "Just a little sugar and a little ice, please. Thank you.",
        "vi": "Chỉ một ít đường và một ít đá thôi nhé. Cảm ơn bạn."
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
