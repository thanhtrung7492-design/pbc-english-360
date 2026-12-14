window.StationCopy = {
  "7": {
    "intro": "Plan a food fair order, listen to a waiter and take turns serving a customer.",
    "names": [
      "Bảng thực đơn",
      "Gian hàng ẩm thực",
      "Góc đóng vai"
    ],
    "kinds": [
      "Vocabulary & grammar",
      "Listening & responding",
      "Speaking practice"
    ],
    "hint": [
      "Rice is uncountable. Use a bowl of rice to count a serving.",
      "Water is uncountable. Count the bottles instead."
    ],
    "wallPrompt": "Choose the phrase that completes the question.",
    "wallNext": "Go to the food stall",
    "roleNext": "Go to the role-play corner",
    "videoPrompt": "Listen to or read the restaurant dialogue. Then order one dish and one drink at the school food fair. You have 50,000 dong. The roast chicken has sold out.",
    "question": "Which polite order includes one available dish and one drink and costs no more than 50,000 dong?",
    "good": [
      [
        "You are asking how much rice the customer wants.",
        "Use how much with the uncountable noun rice.",
        "The customer can answer “A bowl of rice, please.”"
      ],
      [
        "You are asking for the number of bottles.",
        "How many goes with the plural noun bottles.",
        "Try ordering: “Two bottles of water, please.”"
      ]
    ],
    "retry": [
      [
        "Ask about the amount of rice.",
        "Rice is uncountable. Try the phrase for an amount.",
        "To count bowls, ask “How many bowls of rice would you like?”"
      ],
      [
        "The question asks for the number of bottles.",
        "Bottles is a plural countable noun.",
        "“How much water do we need?” asks about the amount of water."
      ]
    ],
    "branchFeedback": [
      [
        "Both the beef noodle soup and orange juice are available.",
        "“A bowl of” and “a glass of” specify the portions. “Could I have …, please?” is a polite request.",
        "35,000 + 15,000 = 50,000 dong. The order fits the budget."
      ],
      [
        "You ordered beef noodle soup and two bottles of mineral water.",
        "Use “How many” to ask about the number of bottles and “How much” to ask about the price.",
        "35,000 + 2 × 10,000 = 55,000 dong. With just one bottle, the order costs 45,000 dong."
      ],
      [
        "You ordered roast chicken and mineral water.",
        "“Could I have …, please?” is a polite way to order.",
        "The meal costs 50,000 dong, but the roast chicken has sold out. Choose a dish that is still available."
      ]
    ],
    "roleHeading": "Order, serve, then swap",
    "roleInstruction": "Choose a role card. Use the food fair menu and speak for one minute in each role. Take 30 seconds to improve a question about quantity or price, then ask it again.",
    "roleLabels": [
      "Customer",
      "Waiter"
    ],
    "roleTasks": [
      "Order one available dish and one drink for up to 50,000 dong. Ask for the total and thank the waiter.",
      "Explain that the roast chicken has sold out. Suggest another dish and give its price. Offer to check the ingredients with the cook."
    ],
    "cardNames": [
      "Preference",
      "Food allergy"
    ],
    "cardTasks": [
      "Your character prefers fried rice to noodles. Tell the waiter what you would like.",
      "Imagine you are allergic to peanuts. Tell the waiter and ask about the ingredients. Use only this fictional situation."
    ],
    "checks": [
      "I ordered an available dish and drink for 50,000 dong or less.",
      "I used a phrase such as “a bowl of” or “a bottle of” to specify the quantity.",
      "I used the language for the preference or allergy on my role card."
    ],
    "menuWords": [
      "gà quay",
      "phở bò",
      "cơm chiên",
      "nem rán",
      "nước khoáng",
      "nước cam",
      "nước chanh"
    ],
    "portions": [
      "a portion of roast chicken",
      "a bowl of beef noodle soup",
      "a plate of fried rice",
      "a portion of spring rolls",
      "a bottle of mineral water",
      "a glass of orange juice",
      "a glass of lemonade"
    ],
    "portionsVi": [
      "một phần gà quay",
      "một bát phở bò",
      "một đĩa cơm chiên",
      "một phần nem rán",
      "một chai nước khoáng",
      "một ly nước cam",
      "một ly nước chanh"
    ],
    "choicesVi": [
      "Cho mình một bát phở bò và một ly nước cam nhé.",
      "Cho mình một bát phở bò và hai chai nước khoáng nhé.",
      "Cho mình một phần gà quay và một chai nước khoáng nhé."
    ],
    "modelVi": "Một bát phở bò giá bao nhiêu? — 35.000 đồng. Bạn muốn mấy chai nước? — Cho mình một chai.",
    "cardsVi": [
      "Mình thích cơm chiên hơn. Cho mình một phần nhé.",
      "Mình dị ứng với lạc. Món này có lạc không? — Để mình hỏi đầu bếp nhé."
    ],
    "questionVi": [
      "Bạn muốn dùng bao nhiêu cơm?",
      "Bạn muốn mấy chai nước?"
    ]
  },
  "9": {
    "intro": "Make an apology, share an experience and interview a classmate.",
    "names": [
      "Góc xin lỗi",
      "Bức tường trải nghiệm",
      "Bàn phỏng vấn và tự đánh giá"
    ],
    "kinds": [
      "Listen & respond",
      "Sharing experiences",
      "Interview in pairs or groups of three"
    ],
    "hint": [
      "Use “Have you ever …?” with a past participle to ask about an experience.",
      "Yesterday is a finished time. Use the past simple."
    ],
    "wallPrompt": "Read a memory card. Choose the form that completes the sentence.",
    "wallNext": "Go to the interview desk",
    "roleNext": "Go to the experience wall",
    "videoPrompt": "Your group is presenting in ten minutes. You left the printed photos at home. Listen to or read the conversation and choose your reply.",
    "question": "You forgot the photos. Which reply helps your group get ready in the next ten minutes?",
    "good": [
      [
        "You are asking about an English club meeting.",
        "Been is the past participle of be.",
        "If the answer is yes, ask “When did you go?”"
      ],
      [
        "You are talking about yesterday’s fashion show.",
        "Took part is the past simple of take part.",
        "Ask “What did you wear?”"
      ]
    ],
    "retry": [
      [
        "The question asks about experience.",
        "Use been after Have you ever.",
        "Then ask about a particular meeting."
      ],
      [
        "Yesterday refers to a finished time.",
        "Use took part with yesterday.",
        "Describe your outfit or how you felt on stage."
      ]
    ],
    "branchFeedback": [
      [
        "You take responsibility and mention the digital copies on your phone.",
        "“I’m really sorry I forgot …” explains why you are apologising. “I’ll put … now” describes your next action.",
        "Your group can present on time. Your partner could say “That’s okay.” or “No problem.”"
      ],
      [
        "You apologise and promise to bring the photos tomorrow.",
        "“I’m really sorry I forgot …” refers to a past mistake. “I’ll bring …” makes a promise.",
        "Your group has ten minutes. Suggest a way to get the photos now, such as using the copies on your phone."
      ],
      [
        "You pass the blame to your partner.",
        "Didn’t takes the base form remind.",
        "Blaming a partner leaves the problem unsolved. Try “I’m sorry I forgot them. Can we use my digital copies?”"
      ]
    ],
    "roleHeading": "Interview and give feedback",
    "roleInstruction": "Choose two or three minutes. Apologise for forgetting the photos and suggest a solution. Interview a partner about an experience. Take 30 seconds to improve one sentence and say it again.",
    "roleLabels": [
      "Interviewee",
      "Interviewer",
      "Observer"
    ],
    "roleTasks": [
      "Apologise for forgetting the photos and offer a solution. Tell your partner what happened, when it happened and how you felt. You may invent an example.",
      "Respond to the apology, then ask “Have you ever …?” If your partner says “Yes, I have”, use the past simple to ask about one occasion.",
      "Listen to both partners. Note two strengths and one sentence to improve. Read the revised sentence together, then rotate roles."
    ],
    "cardNames": [
      "Core interview",
      "Extend the interview"
    ],
    "cardTasks": [
      "Apologise and offer a solution. Include what happened, when it happened and how you felt.",
      "Keep the three core details. Add where it happened and what you learned if you wish."
    ],
    "checks": [
      "I apologised for forgetting the photos.",
      "I suggested a specific solution.",
      "I said what happened.",
      "I said when it happened.",
      "I described how I felt."
    ],
    "extra": [
      "I added the place.",
      "I explained what I learned."
    ],
    "storyVi": [
      "Câu lạc bộ tiếng Anh của trường",
      "Trình diễn thời trang chào mừng Ngày Văn hóa Việt Nam",
      "Lễ hội văn hóa dân gian ở trường"
    ],
    "stories": [
      [
        "Tuần trước, mình đến sinh hoạt câu lạc bộ. Mình nói tiếng Anh với một bạn và thấy tự tin hơn.",
        "Bạn đã bao giờ tham gia một buổi sinh hoạt câu lạc bộ tiếng Anh chưa?",
        "Hai bạn đã nói về chủ đề gì? Bạn cảm thấy thế nào?",
        "go to an English club meeting",
        "tham gia một buổi sinh hoạt câu lạc bộ tiếng Anh"
      ],
      [
        "Mình tham gia buổi trình diễn thời trang của trường nhân Ngày Văn hóa Việt Nam. Mình mặc trang phục truyền thống và cảm thấy tự hào.",
        "Bạn đã bao giờ tham gia trình diễn thời trang chưa?",
        "Bạn đã mặc gì? Bạn cảm thấy thế nào khi lên sân khấu?",
        "take part in a fashion show",
        "tham gia trình diễn thời trang"
      ],
      [
        "Mình tham gia lễ hội văn hóa dân gian của trường tháng trước. Mình chơi trò chơi dân gian và thấy hào hứng.",
        "Bạn đã từng tham gia lễ hội văn hóa dân gian chưa?",
        "Bạn đã chơi trò gì? Bạn cảm thấy thế nào?",
        "take part in a festival",
        "tham gia lễ hội"
      ]
    ],
    "choicesVi": [
      "Mình thật sự xin lỗi vì quên mang ảnh. Điện thoại mình có lưu ảnh. Mình sẽ chèn vào bài trình chiếu ngay.",
      "Mình thật sự xin lỗi vì quên mang ảnh. Ngày mai mình sẽ mang ảnh đến trường.",
      "Đâu phải lỗi của mình. Bạn có nhắc mình đâu."
    ],
    "modelVi": "Mình thật sự xin lỗi vì quên mang ảnh. Mình sẽ chèn ảnh số ngay. — Không sao đâu. Bạn đã bao giờ tham gia trình diễn thời trang chưa? — Mình tham gia rồi. — Bạn tham gia khi nào? — Vào Ngày Văn hóa Việt Nam. Mình mặc trang phục truyền thống và cảm thấy tự hào.",
    "cardsVi": [
      "Mình thật sự xin lỗi vì quên mang ảnh. Mình sẽ chèn ảnh số ngay. Tuần trước, mình đến sinh hoạt câu lạc bộ tiếng Anh. Mình thấy tự tin hơn.",
      "Chúng mình gặp nhau ở trường. Mình học được cách giới thiệu một người bạn bằng tiếng Anh."
    ],
    "questionVi": [
      "Bạn đã bao giờ tham gia một buổi sinh hoạt câu lạc bộ tiếng Anh chưa?",
      "Hôm qua mình đã tham gia trình diễn thời trang."
    ]
  }
};
