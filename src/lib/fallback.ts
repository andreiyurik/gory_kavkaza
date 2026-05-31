export const fallbackHero = {
  title: 'Горы Кавказа',
  subtitle: 'Профессиональные восхождения и треккинги с гидами, которые знают горы изнутри. От Эльбруса до восьмитысячников.',
  image: null,
};

export const fallbackTours = [
  {
    _id: 't1', category: 'elbrus', photo: 'elbrus-south',
    name: 'Эльбрус с Юга', duration: '8–10 дней', difficulty: 'Лёгкий',
    price: 59000, currency: '₽',
    description: 'Самый популярный маршрут на высшую точку Европы (5642 м). Комфортное восхождение по классическому южному склону с проживанием в приютах.',
    highlights: ['Высота 5642 м', 'Канатная дорога', 'Тёплые приюты'],
    imageUrl: null,
  },
  {
    _id: 't2', category: 'kazbek', photo: 'kazbek-south',
    name: 'Казбек с Юга (Грузия)', duration: '8–10 дней', difficulty: 'Лёгкий',
    price: 650, currency: '$',
    description: 'Восхождение на священную гору Грузии (5054 м) с базой в монастыре Гергети. Один из красивейших маршрутов Большого Кавказа.',
    highlights: ['5054 м', 'Монастырь Гергети', 'Грузинская кухня'],
    imageUrl: null,
  },
  {
    _id: 't3', category: 'elbrus', photo: 'elbrus-north',
    name: 'Эльбрус с Севера', duration: '10–12 дней', difficulty: 'Средний',
    price: 65000, currency: '₽',
    description: 'Дикий северный склон — меньше людей, больше первозданности. Маршрут для тех, кто ищет настоящее приключение.',
    highlights: ['Северное плато', 'Без толпы', 'Палаточный лагерь'],
    imageUrl: null,
  },
  {
    _id: 't4', category: 'high', photo: 'lenin-peak',
    name: 'Пик Ленина', duration: '20–24 дня', difficulty: 'Сложный',
    price: 1800, currency: '$',
    description: 'Семитысячник в Памире (7134 м). Акклиматизация, высотная подготовка, опыт восхождений на 5000+ обязателен.',
    highlights: ['7134 м', 'Памир, Киргизия', 'Вершина с командой Артёма'],
    imageUrl: null,
  },
  {
    _id: 't5', category: 'trekking', photo: 'everest-base-camp',
    name: 'Базовый лагерь Эвереста', duration: '14–16 дней', difficulty: 'Средний',
    price: 2200, currency: '$',
    description: 'Легендарный маршрут через Намче-Базар к подножью Эвереста (5364 м). Шерпы, буддийские монастыри, ледник Кхумбу.',
    highlights: ['5364 м', 'Непал', 'Ледник Кхумбу'],
    imageUrl: null,
  },
  {
    _id: 't6', category: 'courses', photo: 'bezengi',
    name: 'Курс альпинизма. Безенги', duration: '12 дней', difficulty: 'Средний',
    price: 45000, currency: '₽',
    description: 'Обучение в легендарном ущелье Безенги — "Кавказских Гималаях". Техника передвижения, страховка, ледовые и скальные занятия.',
    highlights: ['Ледник Безенги', 'Под руководством КМС', 'Сертификат'],
    imageUrl: null,
  },
];

export const fallbackStats = [
  { value: 2017, suffix: '', label: 'год основания' },
  { value: 9, suffix: '+', label: 'лет в горах' },
  { value: 1000, suffix: '+', label: 'клиентов' },
  { value: 30, suffix: '+', label: 'маршрутов' },
];

export const fallbackAbout = {
  title: 'Мы знаем горы изнутри',
  description: 'С 2017 года мы помогаем людям открыть для себя горы. Наш основатель Артём Ценцевицкий — КМС по альпинизму, 15+ лет в горах, поднялся на восьмитысячник без кислорода. Любимая гора — Хан-Тенгри.',
  motto: 'Взойдите на вершины мира с теми, кто знает горы изнутри',
  image: null,
};

export const fallbackGuides = [
  {
    _id: 'g1', name: 'Артём Ценцевицкий', role: 'Основатель',
    credential: 'КМС по альпинизму', note: 'Восьмитысячник без кислорода',
    experience: '15+ лет', photo: 'artem-tsentsevitsky', imageUrl: null,
  },
  {
    _id: 'g2', name: 'Дмитрий Ракицкий', role: 'Старший гид',
    credential: 'КМС, спасатель МЧС', note: 'Центральный Кавказ',
    experience: '15+ лет', photo: 'dmitry-rakitsky', imageUrl: null,
  },
  {
    _id: 'g3', name: 'Павел Демахин', role: 'Гид',
    credential: 'Провизор и психолог', note: 'Безопасность и поддержка',
    experience: '10+ лет', photo: 'pavel-demakhin', imageUrl: null,
  },
  {
    _id: 'g4', name: 'Анна Захаренко', role: 'Гид',
    credential: 'КМС по альпинизму', note: 'Высотные восхождения',
    experience: '10+ лет', photo: 'anna-zakharenko', imageUrl: null,
  },
];

export const fallbackReviews = [
  {
    _id: 'r1', name: 'Мария', route: 'Эльбрус с Севера',
    text: 'Команда была внимательной и поддерживающей на каждом шагу. Невероятная дружеская атмосфера — чувствовала себя в надёжных руках.',
  },
  {
    _id: 'r2', name: 'Вячеслав', route: 'Пик Ленина, 7134 м',
    text: 'Взошёл со второй попытки — и это благодаря команде Артёма, Димы и Дениса. Они не дали сдаться. Это был один из лучших опытов в моей жизни.',
  },
  {
    _id: 'r3', name: 'Юлия', route: 'Казбек с Юга',
    text: '«Это путешествие стало маленькой жизнью» — именно так я описала его друзьям. Отдельное спасибо Павлу и Саше за заботу и внимание.',
  },
  {
    _id: 'r4', name: 'Катя', route: 'Казбек с Юга, 5054 м',
    text: 'Я боялась — но Кирилл и Саша помогли преодолеть страх. Стоя на вершине, я плакала от счастья. Это невозможно забыть.',
  },
];

export const fallbackGallery = [
  { _id: 'g1', alt: 'Рассвет над Эльбрусом', imageUrl: null },
  { _id: 'g2', alt: 'Монастырь Гергети под Казбеком', imageUrl: null },
  { _id: 'g3', alt: 'Ледник Безенги', imageUrl: null },
  { _id: 'g4', alt: 'Высотный лагерь на Пике Ленина', imageUrl: null },
  { _id: 'g5', alt: 'Треккинг к базовому лагерю Эвереста', imageUrl: null },
  { _id: 'g6', alt: 'Связка на снежном склоне', imageUrl: null },
  { _id: 'g7', alt: 'Палаточный лагерь на северном плато', imageUrl: null },
  { _id: 'g8', alt: 'Вершина на закате', imageUrl: null },
];

export const fallbackSettings = {
  siteName: 'Горы Кавказа',
  whatsapp: '375298741604',
  whatsapp2: '375333782803',
  telegram: 'k_kazaryasha',
  instagram: 'gory.kavkaza.ge',
  vk: 'gory_kavkaza_ru',
  phones: ['+375 29 874-16-04', '+375 33 378-28-03'],
};
