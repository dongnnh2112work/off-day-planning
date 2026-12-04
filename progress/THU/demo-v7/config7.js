/* Off Day demo v7 config — 12 animals drawn by Thư (Drive › Assets › Thú).
   Enclosure positions/attach points reuse demo 5 map slots (path-graph.js). */
window.OFFDAY_CONFIG = {
  STORAGE_KEY: 'offday_v7',
  TOTAL: 12,                 // Thư: 1/12 everywhere
  DRAW_SECONDS: 60,
  START_ANIMAL: 'huoucaoco', // first scan already happened here (Figma: Hươu cao cổ)
  FALLBACK_FACT: 'Fact về chuồng này sẽ được cập nhật sau. Dòng chữ tạm giữ chỗ đủ hai dòng cho bản demo.',
  TITLE: { name: 'Vị thần tốc độ', desc: 'Bạn chỉ cần 15 giây để vẽ hoàn thiện một con vật' },
  DEFAULT_NAME: 'Thanh Thư',
  MOTIONS: ['bounce', 'orbit', 'slide'],
  /* slot = demo 5 enclosure whose map position + path attach point is reused */
  ANIMALS: [
    { id: 'huoucaoco', name: 'Hươu cao cổ', slot: 'huou',   motion: 'bounce', fact: 'Hoa văn đốm như vân tay, không con nào giống con nào' },
    { id: 'voi',       name: 'Voi',         slot: 'voi',    motion: 'slide',  fact: 'Cụ voi Chuông đã hơn 67 tuổi, về từ Campuchia khi còn nhỏ' },
    { id: 'tegiac',    name: 'Tê giác',     slot: 'tegiac', motion: 'orbit',  fact: 'Mỗi ngày ăn khoảng 90 kg cỏ, mê bắp trái' },
    { id: 'nguavan',   name: 'Ngựa vằn',    slot: 'ngua',   motion: 'slide',  fact: 'Sọc mỗi con là duy nhất, dưới lớp lông là da màu đen' },
    { id: 'dadieu',    name: 'Đà điểu',     slot: 'dadieu', motion: 'bounce', fact: 'Loài chim duy nhất có 2 ngón chân' },
    { id: 'hama',      name: 'Hà mã',       slot: 'hama',   motion: 'orbit',  fact: 'Ăn cỏ nhưng lực cắn khoảng 800 kg/cm²' },
    { id: 'vuon',      name: 'Vượn má trắng', slot: 'vuon', motion: 'bounce', fact: null },
    { id: 'gaumeo',    name: 'Gấu mèo',     slot: 'gau',    motion: 'orbit',  fact: null },
    { id: 'huou',      name: 'Hươu',        slot: 'ho',     motion: 'slide',  fact: null },
    { id: 'linhduong', name: 'Linh dương',  slot: 'sutu',   motion: 'bounce', fact: null },
    { id: 'kyda',      name: 'Kỳ đà',       slot: 'casau',  motion: 'slide',  fact: null },
    { id: 'nhim',      name: 'Nhím',        slot: 'meerkat', motion: 'orbit', fact: null }
  ],
  LANDMARKS: [ { id: 'cong-a', name: 'Cổng' } ],
  PATH_EDGES: [],
  STEP_METERS: 0.75,
  HINT_OPACITY: 0.15,        // Thư: 15% on board and map
  BRUSH: 12                  // px at the 361px board (was 8; Thư round 2: bigger)
};
