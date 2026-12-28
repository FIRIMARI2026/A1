import type { AppLanguage, StudioView } from "./types";

export interface UiCopy {
  brandSubtitle: string;
  newChat: string;
  searchChats: string;
  noChats: string;
  history: string;
  deleteChat: string;
  exportChat: string;
  lightMode: string;
  darkMode: string;
  nav: Record<StudioView, string>;
  navDesc: Record<StudioView, string>;
  welcomeTitle: string;
  welcomeSubtitle: string;
  inputPlaceholder: string;
  send: string;
  stop: string;
  webSearch: string;
  mapsSearch: string;
  thinking: string;
  instructions: string;
  instructionsPlaceholder: string;
  attachFile: string;
  recordVoice: string;
  stopRecording: string;
  transcribing: string;
  readAloud: string;
  stopAudio: string;
  copy: string;
  copied: string;
  previewCode: string;
  sources: string;
  places: string;
  reasoning: string;
  clearChat: string;
  starters: Array<{ title: string; prompt: string }>;
  // Code Studio
  codeTitle: string;
  codeSubtitle: string;
  codePlaceholder: string;
  buildBtn: string;
  codeTab: string;
  previewTab: string;
  splitTab: string;
  downloadHtml: string;
  resetCode: string;
  codeStarters: Array<{ label: string; prompt: string }>;
  // Vision Studio
  visionTitle: string;
  visionSubtitle: string;
  uploadDrop: string;
  analyzeBtn: string;
  visionPromptPlaceholder: string;
  visionModes: {
    general: string;
    ocr: string;
    summary: string;
    json: string;
    qa: string;
  };
  // Voice Studio
  voiceTitle: string;
  voiceSubtitle: string;
  ttsTab: string;
  podcastTab: string;
  transcribeTab: string;
  generateAudio: string;
  generateScript: string;
  downloadWav: string;
  transcribeBtn: string;
  // Writer Studio
  writerTitle: string;
  writerSubtitle: string;
  translateMode: string;
  writeMode: string;
  runBtn: string;
  // Research Studio
  researchTitle: string;
  researchSubtitle: string;
  webResearchTab: string;
  mapsResearchTab: string;
  researchPlaceholder: string;
  researchBtn: string;
  useLocation: string;
  locationActive: string;
}

export const UI_COPY: Record<AppLanguage, UiCopy> = {
  uz: {
    brandSubtitle: "Zamonaviy sun'iy intellekt platformasi",
    newChat: "Yangi suhbat",
    searchChats: "Suhbatlardan qidirish...",
    noChats: "Saqlangan suhbatlar yo'q",
    history: "Tarix",
    deleteChat: "O'chirish",
    exportChat: "Yuklab olish",
    lightMode: "Yorug' rejim",
    darkMode: "Tungi rejim",
    nav: {
      chat: "Suhbat",
      code: "Kod studiyasi",
      vision: "Hujjat va rasm",
      voice: "Ovoz studiyasi",
      writer: "Yozish va tarjima",
      research: "Tadqiqot",
      data: "Ma'lumotlar",
      planner: "Reja va vazifalar",
      study: "Ta'lim va test",
      lab: "G'oya va Prompt",
      design: "Rasm va dizayn",
    },
    navDesc: {
      chat: "Savol, tahlil va muloqot",
      design: "Logo, poster, banner va vektor",
      code: "Veb-ilova va jonli natija",
      vision: "PDF, chek, rasm va OCR",
      voice: "Nutq yaratish va tanish",
      writer: "Matn va ko'p tilli tarjima",
      research: "Jonli internet va xarita",
      data: "CSV tahlil va grafiklar",
      planner: "Maqsaddan aniq rejaga",
      study: "Test, flashcard va konspekt",
      lab: "Prompt, biznes va ekspertlar",
    },
    welcomeTitle: "Bugun nimada yordam beray?",
    welcomeSubtitle:
      "AeroX bilan muloqot qiling, kod yozing, hujjatlarni tahlil qiling, ovoz yarating yoki jonli ma'lumot qidiring.",
    inputPlaceholder: "Savolingizni yozing, havola qo'shing yoki fayl tashlang...",
    send: "Yuborish",
    stop: "To'xtatish",
    webSearch: "Internet",
    mapsSearch: "Xarita",
    thinking: "Fikrlash",
    instructions: "Ko'rsatma",
    instructionsPlaceholder:
      "Masalan: Har doim qisqa, aniq va misollar bilan javob ber...",
    attachFile: "Fayl qo'shish",
    recordVoice: "Ovozli kiritish",
    stopRecording: "Yozuvni to'xtatish",
    transcribing: "Ovoz matnga aylantirilmoqda...",
    readAloud: "O'qib berish",
    stopAudio: "To'xtatish",
    copy: "Nusxalash",
    copied: "Nusxalandi",
    previewCode: "Natijani ko'rish",
    sources: "Manbalar",
    places: "Joylar",
    reasoning: "Fikrlash jarayoni",
    clearChat: "Tozalash",
    starters: [
      {
        title: "Biznes-reja tuzish",
        prompt:
          "Toshkentda kichik zamonaviy qahvaxona ochish uchun bosqichma-bosqich biznes-reja, xarajatlar smetasi va marketing strategiyasini tuzib ber.",
      },
      {
        title: "Python va algoritm",
        prompt:
          "FastAPI yordamida JWT autentifikatsiya, ma'lumotlarni tekshirish va xatolarni boshqarishga ega minimal backend namunasini yozib tushuntirib ber.",
      },
      {
        title: "Ilmiy tushuntirish",
        prompt:
          "Kvant kompyuterlari oddiy kompyuterlardan nimasi bilan farq qilishini hayotiy misollar bilan sodda va chuqur tushuntirib ber.",
      },
      {
        title: "So'nggi yangiliklar",
        prompt:
          "Sun'iy intellekt sohasidagi eng so'nggi muhim yangiliklar va trendlarni manbalari bilan qisqa xulosa qilib ber.",
      },
    ],
    codeTitle: "Kod studiyasi",
    codeSubtitle:
      "Bir gap bilan interaktiv sahifa, kalkulyator, o'yin yoki boshqaruv panelini yarating va darhol sinab ko'ring.",
    codePlaceholder:
      "Masalan: Zamonaviy Pomodoro taymeri va vazifalar ro'yxati ilovasini yarat...",
    buildBtn: "Yaratish",
    codeTab: "Kod",
    previewTab: "Ko'rish",
    splitTab: "Yonma-yon",
    downloadHtml: "HTML yuklash",
    resetCode: "Tozalash",
    codeStarters: [
      {
        label: "Moliyaviy kalkulyator",
        prompt:
          "Oylik daromad va xarajatlarni kiritib jamg'arma hamda SVG diagrammani ko'rsatadigan zamonaviy shaxsiy budjet kalkulyatorini yarat.",
      },
      {
        label: "Pomodoro va vazifalar",
        prompt:
          "Ish va tanaffus taymeri, vazifalar ro'yxati va kunlik statistika bilan chiroyli Pomodoro ilovasini yarat.",
      },
      {
        label: "2048 o'yini",
        prompt:
          "Klaviatura va telefon barmoq surishida ishlaydigan, ochko hisoblovchi zamonaviy 2048 boshqotirma o'yinini yarat.",
      },
      {
        label: "Landing sahifa",
        prompt:
          "Zamonaviy elektr avtomobillar brendi uchun chiroyli animatsiyali, bo'limlarga boy zamonaviy mahsulot sahifasini yarat.",
      },
    ],
    visionTitle: "Hujjat va rasm tahlili",
    visionSubtitle:
      "Rasm, PDF, shartnoma, chek yoki jadval yuklang — matnni o'qing, xulosa oling yoki JSON formatga aylantiring.",
    uploadDrop: "Faylni bu yerga tashlang yoki tanlang (PNG, JPG, PDF, TXT, CSV)",
    analyzeBtn: "Tahlil qilish",
    visionPromptPlaceholder: "Qo'shimcha savol yoki topshiriq (ixtiyoriy)...",
    visionModes: {
      general: "Umumiy tahlil",
      ocr: "Matnni o'qish (OCR)",
      summary: "Qisqa xulosa",
      json: "JSON ajratish",
      qa: "Savol-javob",
    },
    voiceTitle: "Ovoz studiyasi",
    voiceSubtitle:
      "Matnni tabiiy ovozga aylantiring, ikki kishilik podcast yozing yoki audioni matnga o'giring.",
    ttsTab: "Matndan ovozga",
    podcastTab: "Podcast dialog",
    transcribeTab: "Ovozdan matnga",
    generateAudio: "Ovoz yaratish",
    generateScript: "Ssenariy yozish",
    downloadWav: "WAV yuklash",
    transcribeBtn: "Matnga aylantirish",
    writerTitle: "Yozish va tarjima",
    writerSubtitle:
      "Maqola, email, Telegram post yozing, tahrirlang yoki matnlarni tabiiy tarzda tarjima qiling.",
    translateMode: "Tarjimon",
    writeMode: "Matn yaratish",
    runBtn: "Bajarish",
    researchTitle: "Jonli tadqiqot",
    researchSubtitle:
      "Haqiqiy vaqtdagi internet qidiruvi, havolalar tahlili va xarita orqali joylarni topish.",
    webResearchTab: "Veb tadqiqot",
    mapsResearchTab: "Xarita va joylar",
    researchPlaceholder: "Qaysi mavzuni chuqur o'rganish kerak?",
    researchBtn: "Qidirish",
    useLocation: "Joylashuvni ulash",
    locationActive: "Joylashuv ulangan",
  },
  en: {
    brandSubtitle: "Next-generation AI workspace",
    newChat: "New chat",
    searchChats: "Search conversations...",
    noChats: "No saved conversations",
    history: "History",
    deleteChat: "Delete",
    exportChat: "Export",
    lightMode: "Light mode",
    darkMode: "Dark mode",
    nav: {
      chat: "Chat",
      code: "Code Studio",
      vision: "Vision & Docs",
      voice: "Voice Studio",
      writer: "Writer & Translate",
      research: "Research",
      data: "Data & Charts",
      planner: "Goal Planner",
      study: "Study & Quiz",
      lab: "Prompt & Idea Lab",
      design: "Design Studio",
    },
    navDesc: {
      chat: "Ask, reason, and collaborate",
      design: "Logos, posters, banners & SVG",
      code: "Build & preview live apps",
      vision: "PDF, OCR, receipts, images",
      voice: "TTS, podcasts, transcription",
      writer: "Draft, polish, and translate",
      research: "Live web & maps grounding",
      data: "Analyze CSV & build charts",
      planner: "Step-by-step goal roadmaps",
      study: "Quizzes, flashcards & notes",
      lab: "Prompts, ventures & experts",
    },
    welcomeTitle: "What can we build today?",
    welcomeSubtitle:
      "Chat with AeroX, write and preview live code, analyze documents, generate natural audio, or research the live web.",
    inputPlaceholder: "Ask anything, paste a link, or drop a file...",
    send: "Send",
    stop: "Stop",
    webSearch: "Web",
    mapsSearch: "Maps",
    thinking: "Thinking",
    instructions: "Instructions",
    instructionsPlaceholder:
      "Example: Keep answers concise with practical examples...",
    attachFile: "Attach file",
    recordVoice: "Voice input",
    stopRecording: "Stop recording",
    transcribing: "Transcribing audio...",
    readAloud: "Listen",
    stopAudio: "Stop",
    copy: "Copy",
    copied: "Copied",
    previewCode: "Live Preview",
    sources: "Sources",
    places: "Places",
    reasoning: "Reasoning process",
    clearChat: "Clear",
    starters: [
      {
        title: "Product Launch Plan",
        prompt:
          "Create a practical 90-day launch plan for a modern coffee brand including budget breakdown, channels, and key milestones.",
      },
      {
        title: "Backend Architecture",
        prompt:
          "Write a clean minimal FastAPI example with JWT authentication, input validation, and structured error handling.",
      },
      {
        title: "Deep Explanation",
        prompt:
          "Explain how quantum computers differ from classical computers using clear everyday analogies and concrete use cases.",
      },
      {
        title: "Latest Tech Trends",
        prompt:
          "Summarize the most significant recent breakthroughs in artificial intelligence with verified web sources.",
      },
    ],
    codeTitle: "Code Studio",
    codeSubtitle:
      "Describe an interactive web app, dashboard, calculator, or game and preview it instantly.",
    codePlaceholder:
      "Example: Build a minimalist Pomodoro timer with a task list and daily stats...",
    buildBtn: "Generate",
    codeTab: "Code",
    previewTab: "Preview",
    splitTab: "Split",
    downloadHtml: "Download HTML",
    resetCode: "Clear",
    codeStarters: [
      {
        label: "Budget Calculator",
        prompt:
          "Build a sleek personal monthly budget calculator with income/expense inputs, savings rate, and an SVG chart.",
      },
      {
        label: "Pomodoro Focus",
        prompt:
          "Create a clean Pomodoro timer app with focus/break modes, task list, and session counter.",
      },
      {
        label: "2048 Game",
        prompt:
          "Build a responsive 2048 puzzle game supporting arrow keys, swipe controls, score tracking, and restart.",
      },
      {
        label: "Product Landing",
        prompt:
          "Create a minimalist modern electric vehicle launch landing page with smooth CSS interactions.",
      },
    ],
    visionTitle: "Vision & Document Analyzer",
    visionSubtitle:
      "Upload images, PDFs, receipts, contracts, or tables for OCR, summaries, Q&A, or JSON extraction.",
    uploadDrop: "Drop a file here or click to upload (PNG, JPG, PDF, TXT, CSV)",
    analyzeBtn: "Analyze",
    visionPromptPlaceholder: "Add a specific question or instruction (optional)...",
    visionModes: {
      general: "General Analysis",
      ocr: "Extract Text (OCR)",
      summary: "Summary",
      json: "Extract JSON",
      qa: "Q&A",
    },
    voiceTitle: "Voice Studio",
    voiceSubtitle:
      "Generate natural speech, produce dual-speaker podcasts, or transcribe audio to text.",
    ttsTab: "Text to Speech",
    podcastTab: "Podcast Dialogue",
    transcribeTab: "Transcribe Audio",
    generateAudio: "Generate Audio",
    generateScript: "Write Script",
    downloadWav: "Download WAV",
    transcribeBtn: "Transcribe",
    writerTitle: "Writer & Translator",
    writerSubtitle:
      "Draft articles, emails, posts, refine prose, or translate naturally across languages.",
    translateMode: "Translate",
    writeMode: "Write & Edit",
    runBtn: "Run",
    researchTitle: "Live Research",
    researchSubtitle:
      "Real-time web intelligence with verified source links and Google Maps place discovery.",
    webResearchTab: "Web Research",
    mapsResearchTab: "Maps & Places",
    researchPlaceholder: "What topic would you like to research?",
    researchBtn: "Search",
    useLocation: "Use Location",
    locationActive: "Location active",
  },
  ru: {
    brandSubtitle: "Современная ИИ-платформа",
    newChat: "Новый чат",
    searchChats: "Поиск по чатам...",
    noChats: "Сохранённых чатов нет",
    history: "История",
    deleteChat: "Удалить",
    exportChat: "Экспорт",
    lightMode: "Светлая тема",
    darkMode: "Тёмная тема",
    nav: {
      chat: "Чат",
      code: "Код-студия",
      vision: "Файлы и фото",
      voice: "Голос-студия",
      writer: "Текст и перевод",
      research: "Исследование",
      data: "Данные и графики",
      planner: "План и задачи",
      study: "Учёба и тесты",
      lab: "Промпт и идеи",
      design: "Дизайн-студия",
    },
    navDesc: {
      chat: "Диалог, анализ и задачи",
      design: "Логотипы, постеры и вектор",
      code: "Создание и живой просмотр",
      vision: "PDF, OCR, чеки и снимки",
      voice: "Озвучка, подкаст, текст",
      writer: "Статьи, правка и перевод",
      research: "Живой веб и карты",
      data: "CSV-анализ и диаграммы",
      planner: "Пошаговый план к цели",
      study: "Тесты, карточки и конспект",
      lab: "Промпты, стартапы и роли",
    },
    welcomeTitle: "Чем помочь сегодня?",
    welcomeSubtitle:
      "Общайтесь с AeroX, пишите и запускайте код, анализируйте документы, создавайте речь или ищите свежие данные.",
    inputPlaceholder: "Задайте вопрос, вставьте ссылку или прикрепите файл...",
    send: "Отправить",
    stop: "Стоп",
    webSearch: "Веб",
    mapsSearch: "Карты",
    thinking: "Мышление",
    instructions: "Инструкции",
    instructionsPlaceholder:
      "Например: Отвечай кратко, по делу и с примерами...",
    attachFile: "Прикрепить файл",
    recordVoice: "Голосовой ввод",
    stopRecording: "Остановить запись",
    transcribing: "Распознавание речи...",
    readAloud: "Озвучить",
    stopAudio: "Стоп",
    copy: "Копировать",
    copied: "Скопировано",
    previewCode: "Предпросмотр",
    sources: "Источники",
    places: "Места",
    reasoning: "Ход рассуждений",
    clearChat: "Очистить",
    starters: [
      {
        title: "Бизнес-план",
        prompt:
          "Составь пошаговый план запуска небольшой современной кофейни с бюджетом, этапами и маркетингом.",
      },
      {
        title: "Backend на Python",
        prompt:
          "Напиши чистый минимальный пример FastAPI с JWT-авторизацией, валидацией данных и обработкой ошибок.",
      },
      {
        title: "Простое объяснение",
        prompt:
          "Объясни, чем квантовые компьютеры отличаются от обычных, на понятных жизненных примерах.",
      },
      {
        title: "Свежие тренды ИИ",
        prompt:
          "Сделай краткий обзор последних важных новостей и трендов в сфере ИИ со ссылками на источники.",
      },
    ],
    codeTitle: "Код-студия",
    codeSubtitle:
      "Опишите интерактивную страницу, калькулятор, игру или дашборд и сразу увидьте результат.",
    codePlaceholder:
      "Например: Создай минималистичный таймер Pomodoro со списком задач...",
    buildBtn: "Создать",
    codeTab: "Код",
    previewTab: "Просмотр",
    splitTab: "Рядом",
    downloadHtml: "Скачать HTML",
    resetCode: "Очистить",
    codeStarters: [
      {
        label: "Калькулятор бюджета",
        prompt:
          "Создай современный калькулятор личного бюджета с доходами, расходами и SVG-диаграммой.",
      },
      {
        label: "Таймер Pomodoro",
        prompt:
          "Создай стильное приложение Pomodoro с режимами работы/отдыха и списком задач.",
      },
      {
        label: "Игра 2048",
        prompt:
          "Создай адаптивную игру 2048 с поддержкой клавиш, свайпов и подсчётом очков.",
      },
      {
        label: "Лендинг",
        prompt:
          "Создай минималистичный лендинг бренда электромобилей с плавными CSS-переходами.",
      },
    ],
    visionTitle: "Анализ документов и фото",
    visionSubtitle:
      "Загружайте фото, PDF, чеки или договоры для OCR, резюме, ответов на вопросы и JSON.",
    uploadDrop: "Перетащите файл сюда или выберите (PNG, JPG, PDF, TXT, CSV)",
    analyzeBtn: "Анализировать",
    visionPromptPlaceholder: "Дополнительный вопрос или задача (необязательно)...",
    visionModes: {
      general: "Общий анализ",
      ocr: "Текст (OCR)",
      summary: "Резюме",
      json: "Извлечь JSON",
      qa: "Вопрос-ответ",
    },
    voiceTitle: "Голос-студия",
    voiceSubtitle:
      "Создавайте естественную речь, подкасты на два голоса или расшифровывайте аудио.",
    ttsTab: "Текст в речь",
    podcastTab: "Подкаст-диалог",
    transcribeTab: "Аудио в текст",
    generateAudio: "Создать аудио",
    generateScript: "Написать сценарий",
    downloadWav: "Скачать WAV",
    transcribeBtn: "Расшифровать",
    writerTitle: "Текст и перевод",
    writerSubtitle:
      "Пишите статьи, письма, посты, редактируйте стиль или точно переводите тексты.",
    translateMode: "Перевод",
    writeMode: "Написание",
    runBtn: "Выполнить",
    researchTitle: "Живое исследование",
    researchSubtitle:
      "Актуальный веб-поиск с проверенными источниками и поиск мест через карты.",
    webResearchTab: "Веб-поиск",
    mapsResearchTab: "Карты и места",
    researchPlaceholder: "Какую тему нужно подробно изучить?",
    researchBtn: "Искать",
    useLocation: "Моя геопозиция",
    locationActive: "Геопозиция активна",
  },
};
