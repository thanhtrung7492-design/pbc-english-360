// Offline-first catalog for English GDPT 2018 Portal (loaded via <script src="./catalog.js"> to avoid file:// CORS)
window.CATALOG_META = {
  version: "1.3.0",
  updatedAt: "2026-12-04",
  curriculum: "GDPT 2018 — Tiếng Anh Global Success (Lớp 7 & Lớp 9)"
};

window.CATALOG = [
  {
    id: "en7-unit5-food-lab",
    coverImage: "assets/images/en7_unit5_food_lab.gif",
    title: "Unit 5 (Lớp 7): Food & Drink — Interactive Practice",
    subject: "Tiếng Anh",
    grade: "7",
    unit: "Unit 5: Food and Drink",
    type: "Luyện tập & Trò chơi tương tác",
    offlineReady: true,
    licenseNote: "Tự biên soạn (1 file offline, Web Audio + Speech)",
    modes: ["projector", "selfstudy"],
    durationMin: 12,
    steps: [
      "Nghe / đọc tình huống tại quán ăn và chọn từ/cấu trúc đúng (How much / How many / some / any).",
      "Theo dõi giải thích ngữ nghĩa – ngữ pháp – ngữ cảnh ngay sau mỗi câu.",
      "Chốt điểm cuối lượt để lưu về bảng tổng hợp Cổng Học Liệu."
    ],
    href: "./en_unit5_practice_lab.html?grade=7",
    demoKind: "interactive"
  },
  {
    id: "en9-unit5-experiences-lab",
    coverImage: "assets/images/en9_unit5_experiences_lab.gif",
    title: "Unit 5 (Lớp 9): Our Experiences — Interactive Practice",
    subject: "Tiếng Anh",
    grade: "9",
    unit: "Unit 5: Our Experiences",
    type: "Luyện tập & Trò chơi tương tác",
    offlineReady: true,
    licenseNote: "Tự biên soạn (1 file offline, Web Audio + Speech)",
    modes: ["projector", "selfstudy"],
    durationMin: 12,
    steps: [
      "Chọn cấu trúc Present Perfect và từ vựng miêu tả trải nghiệm đúng ngữ cảnh.",
      "Nghe phát âm mẫu (nếu trình duyệt hỗ trợ SpeechSynthesis) và xem giải thích tức thì.",
      "Lưu kết quả ẩn danh về bảng tổng hợp Cổng Học Liệu."
    ],
    href: "./en_unit5_practice_lab.html?grade=9",
    demoKind: "interactive"
  },
  {
    id: "en7-unit5-courtyard360",
    coverImage: "assets/images/en7_unit5_courtyard360.webp",
    coverStill: "assets/images/en7_unit5_courtyard360_still.webp",
    title: "Sân trường 360° (Lớp 7) — Unit 5: Food and Drink",
    subject: "Tiếng Anh",
    grade: "7",
    unit: "Unit 5: Food and Drink",
    type: "Tham quan 360° + Hội thoại en-GB",
    offlineReady: true,
    licenseNote: "Học liệu tham quan sân trường",
    modes: ["projector", "selfstudy"],
    durationMin: 15,
    steps: [
      "Xoay toàn cảnh 360° tìm 3 hotspot đối thoại tại sân trường.",
      "Xem hội thoại giọng Anh-Anh (en-GB) kèm phụ đề đồng bộ.",
      "Hoàn thành câu hỏi rẽ nhánh theo 3 tầng phản hồi."
    ],
    href: "./courtyard_360/unit5_grade7_food_and_drink_360/index.html",
    demoKind: "panorama360"
  },
  {
    id: "en9-unit5-experiences360",
    coverImage: "assets/images/en9_unit5_experiences360.webp",
    coverStill: "assets/images/en9_unit5_experiences360_still.webp",
    title: "Sân trường 360° (Lớp 9) — Unit 5: Our Experiences",
    subject: "Tiếng Anh",
    grade: "9",
    unit: "Unit 5: Our Experiences",
    type: "Tham quan 360° + Hội thoại en-GB",
    offlineReady: true,
    licenseNote: "Học liệu tham quan sân trường",
    modes: ["projector", "selfstudy"],
    durationMin: 15,
    steps: [
      "Khám phá tình huống trải nghiệm qua các điểm mốc 360°.",
      "Phân biệt thì Hiện tại hoàn thành trong hội thoại thực tế.",
      "Ghi nhận điểm và tự đánh giá cuối chặng."
    ],
    href: "./courtyard_360/unit5_grade9_our_experiences_360/index.html",
    demoKind: "panorama360"
  }
];
