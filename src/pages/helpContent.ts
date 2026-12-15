import { allEntries } from '../app/navigation';

export type HelpPageId = 'overview' | 'sections' | 'questions' | 'data' | 'feedback';

export type HelpAction =
  | { label: string; to: string }
  | { label: string; openSiteSearch: true };

export interface HelpSourceRef {
  label: string;
  to: string;
  external?: boolean;
}

export interface HelpInlineLink {
  label: string;
  to: string;
  description?: string;
  external?: boolean;
}

export interface HelpSubsection {
  id: string;
  title: string;
  paragraphs: string[];
  action?: HelpAction;
}

export interface HelpSection {
  id: string;
  title: string;
  shortTitle?: string;
  paragraphs: string[];
  bullets?: HelpInlineLink[];
  action?: HelpAction;
  subsections?: HelpSubsection[];
}

export interface HelpPageDoc {
  id: HelpPageId;
  title: string;
  lead?: string;
  sections: HelpSection[];
}

export interface HelpTocItem {
  id: string;
  title: string;
  level: 2 | 3;
}

export interface HelpResult {
  title: string;
  category: string;
  href: string;
  preview: string;
  index: string;
  external?: boolean;
}

const descriptions: Record<string, string> = {
  '/media': 'Рисунки, скриншоты и видео участников. Работы можно искать по игре, персонажу или тегу.',
  '/users': 'Профили участников чата. Здесь можно найти человека по имени и посмотреть его персонажей и работы.',
  '/characters': 'Герои из игр и роли участников чата.',
  '/tierlists': 'Рейтинги персонажей от участников. Откройте тирлист, чтобы посмотреть, кого автор поставил выше.',
  '/calendar': 'Баннеры, игровые события и дни рождения участников и персонажей.',
  '/news': 'Объявления сообщества и новости о том, что изменилось на сайте.',
  '/lore': 'Шуточная хронология игр и чата. Выберите главу одной игры и откройте исходное сообщение в Telegram.',
  '/insights': 'О чём говорили в чате и какие слова чаще встречались вместе.',
  '/commands': 'Команды бота Паймон с примерами для чата в Telegram.',
};

export const helpDestinations = allEntries
  .filter(entry => entry.href !== '/help')
  .map(entry => ({
    ...entry,
    description: descriptions[entry.href] ?? entry.description,
  }));

const destinationByHref = new Map(helpDestinations.map(entry => [entry.href, entry]));

function destBullet(href: string): HelpInlineLink | null {
  const entry = destinationByHref.get(href);
  if (!entry) return null;
  return {
    label: entry.label,
    to: entry.href,
    description: entry.description,
    external: !entry.internal,
  };
}

function pickBullets(hrefs: string[]): HelpInlineLink[] {
  return hrefs.map(destBullet).filter((item): item is HelpInlineLink => item !== null);
}

const knownSectionHrefs = new Set([
  '/media',
  '/users',
  '/characters',
  '/news',
  '/calendar',
  '/insights',
  '/tierlists',
  '/commands',
]);

const extraDestinations = helpDestinations.filter(entry => !knownSectionHrefs.has(entry.href));

export const helpQuestions = [
  {
    id: 'find-on-site',
    title: 'Как найти игрока, работу или команду?',
    shortTitle: 'Поиск по сайту',
    text: ['Нажмите на лупу в меню сайта и введите имя, название работы, тег, команду или фразу из лора. Если результатов много, выберите нужную категорию. На компьютере можно открыть поиск клавишами Ctrl+K, на Mac — ⌘K.'],
    keywords: 'найти человека пользователя ник имя игрока поиск хоткей горячие клавиши',
    action: { label: 'Открыть поиск по сайту', openSiteSearch: true } as HelpAction,
  },
  {
    id: 'filter-gallery',
    title: 'Как найти работы по игре или персонажу?',
    shortTitle: 'Фильтры галереи',
    text: ['В галерее откройте «Фильтры» и выберите игру, персонажа или тег. Там же можно оставить только фото или видео и задать даты публикации. Если нашлась подходящая работа, нажмите на её тег, чтобы увидеть другие работы с тем же тегом.'],
    keywords: 'галерея материалы картинки скриншоты арт фильтр поиск игры тег геншин хонкай',
    action: { label: 'Открыть галерею', to: '/media' } as HelpAction,
  },
  {
    id: 'share-work',
    title: 'Как поделиться работой из галереи?',
    shortTitle: 'Поделиться работой',
    text: ['Откройте работу и скопируйте ссылку из адресной строки браузера. По ней откроется именно эта работа.'],
    keywords: 'арт картинка рисунок фото видео ссылка автор поделиться отправить скопировать',
    action: { label: 'Открыть галерею', to: '/media' } as HelpAction,
  },
  {
    id: 'canonical-and-player-characters',
    title: 'Чем персонаж из игры отличается от роли в чате?',
    shortTitle: 'Персонажи и роли',
    text: ['Страница персонажа — о герое из игры. Там можно узнать его день рождения, посмотреть связанные работы и найти участников, у которых есть такая роль. Карточка роли — о том, как конкретный участник представляет этого героя в чате. У одного героя может быть несколько ролей с разными именами и историями.'],
    keywords: 'персонаж канонический карточка роль игрок владелец разница',
    action: { label: 'Открыть каталог персонажей', to: '/characters' } as HelpAction,
  },
  {
    id: 'missing-character',
    title: 'Почему я не вижу персонажа в каталоге?',
    shortTitle: 'Полный каталог персонажей',
    text: ['По умолчанию показан весь каталог игр по алфавиту. Если нужного персонажа не видно, проверьте выбранную игру, фильтры или отключите режим «Только привязанные».'],
    keywords: 'не могу найти персонажа нет героя полный каталог привязанные показать всех персонажей',
    action: { label: 'Открыть каталог персонажей', to: '/characters' } as HelpAction,
  },
  {
    id: 'event-dates',
    title: 'Когда начинается или заканчивается баннер?',
    shortTitle: 'Даты баннеров и событий',
    text: ['Откройте календарь, выберите игру и нажмите на карточку баннера или события. Там видны даты начала и конца. Если известно точное время, оно тоже указано. На компьютере в режиме «Шкала» можно сравнить даты нескольких событий.'],
    keywords: 'конец начало срок молитва ивент геншин genshin хонкай honkai zzz расписание когда закончится баннер стрим',
    action: { label: 'Открыть календарь', to: '/calendar' } as HelpAction,
  },
  {
    id: 'use-bot',
    title: 'Куда отправлять команды бота?',
    shortTitle: 'Команды бота',
    text: ['Команды отправляют в чат сообщества в Telegram. На сайте можно найти команду, посмотреть пример переписки и скопировать её для отправки.'],
    keywords: 'бот телеграм telegram slash команда подписка уведомления sub',
    action: { label: 'Открыть команды бота', to: '/commands' } as HelpAction,
  },
  {
    id: 'download-tierlist',
    title: 'Как сохранить тирлист картинкой?',
    shortTitle: 'Скачать тирлист',
    text: ['Откройте тирлист и нажмите «Скачать PNG». Если включены фильтры, на картинку попадут только персонажи, которые сейчас видны. Чтобы сохранить весь тирлист, сначала сбросьте фильтры.'],
    keywords: 'тирлист тирлисты рейтинг скачать скачивание сохранить сохранение картинка изображение png экспорт',
    action: { label: 'Открыть тирлисты', to: '/tierlists' } as HelpAction,
  },
  {
    id: 'read-chat-map',
    title: 'Как читать Карту чата?',
    shortTitle: 'Карта чата',
    text: ['Выберите период и нажмите на слово. Вы увидите, сколько раз оно встречалось и с какими словами его чаще употребляли. Чем толще линия между двумя словами, тем сильнее их связь. На компьютере наведите на линию, чтобы увидеть число общих сообщений.'],
    keywords: 'граф чат статистика анализ переписки темы слова кластеры',
    action: { label: 'Открыть Карту чата', to: '/insights' } as HelpAction,
  },
  {
    id: 'profile-changes',
    title: 'Как поменять имя или аватар в профиле?',
    shortTitle: 'Изменить профиль',
    text: ['Напишите администратору чата в Telegram. Пришлите ссылку на свой профиль и скажите, что поменять. Если хотите обновить аватар, приложите новое изображение. Так же можно попросить исправить дату рождения или описание.'],
    keywords: 'изменить правка исправление день рождения др данные ник фото фотография смена аватарки редактировать профиль',
    action: { label: 'Как найти администратора', to: '#feedback' } as HelpAction,
  },
  {
    id: 'page-error',
    title: 'Что делать, если страница не открывается?',
    shortTitle: 'Страница не открывается',
    text: ['Нажмите «Повторить», если такая кнопка есть. Если её нет, обновите страницу. Если это не помогло, пришлите администратору ссылку и напишите, что у вас не получилось.'],
    keywords: 'ошибка баг сбой сломалось не работает загрузка не грузится поддержка помощь',
    action: { label: 'Как сообщить об ошибке', to: '#report-bug' } as HelpAction,
  },
];

export const helpData = [
  {
    id: 'public-profiles',
    title: 'Что другие видят в моём профиле?',
    text: [
      'Другие посетители видят имя и аватар из каталога. Если в профиле есть описание, список игр, персонажи, день рождения или работы, эти сведения тоже видны. День рождения может появиться и в календаре.',
      'Если к работе или новости привязан профиль автора, посетители могут открыть его по имени рядом с публикацией.',
    ],
    keywords: 'публичные личные персональные данные аватар ник день рождения др медиа авторство',
    action: { label: 'Как изменить профиль', to: '#profile-changes' } as HelpAction,
  },
  {
    id: 'chat-source',
    title: 'Откуда берутся слова на Карте чата?',
    text: ['Карта построена по сохранённой истории чата. Она показывает, какие слова чаще встречались в переписке и какие слова появлялись в одних и тех же сообщениях. На карте можно выбрать период.'],
    keywords: 'телеграм telegram архив чата история сообщения данные граф статистика',
    action: { label: 'Открыть Карту чата', to: '/insights' } as HelpAction,
  },
  {
    id: 'browser-storage',
    title: 'Что сайт запоминает в браузере?',
    text: [
      'Браузер запоминает отметки «Нравится» и «Избранное», громкость и отключение звука в видео, а также до пяти последних запросов общего поиска. Очистка данных сайта сбросит эти настройки и отметки.',
      'На компьютере Paimon запоминает выбранный вид календаря на год в файле cookie paimon_calendar_view. На телефоне без прямой ссылки на шкалу открывается список. Браузер также хранит резервную копию расписания и запоминает место в каталоге игроков на время перехода в профиль.',
      'Чтобы удалить только историю, откройте поиск по сайту с пустым полем и нажмите «Очистить историю». Для поиска по сайту Paimon отправляет запросы от двух символов на сервер. Запросы в этой справке обрабатываются в браузере.',
    ],
    keywords: 'удалить очистить историю запросы локально кеш cookies куки избранное лайк конфиденциальность звук громкость видео календарь paimon_calendar_view',
    action: { label: 'Открыть поиск по сайту', openSiteSearch: true } as HelpAction,
  },
  {
    id: 'calendar-sources',
    title: 'Откуда берутся даты в календаре?',
    text: ['Даты баннеров и игровых событий обычно приходят из игровых источников. В карточке события может быть ссылка на источник. Дни рождения участников берутся из данных сообщества. Если дата кажется неверной, пришлите название игры, событие и дату, которую видите.'],
    keywords: 'внешние сервисы ленты откуда дата время баннер ивенты данные календаря',
    action: { label: 'Как сообщить о неверной дате', to: '#fix-data' } as HelpAction,
  },
];

const feedbackTopics = [
  {
    id: 'report-bug',
    title: 'Как сообщить об ошибке?',
    shortTitle: 'Сообщить об ошибке',
    text: ['Пришлите ссылку на страницу и напишите, что вы нажали и что произошло. Если есть скриншот, приложите его.'],
    keywords: 'баг ошибка сбой проблема не работает',
  },
  {
    id: 'fix-data',
    title: 'Как убрать публикацию или исправить ошибку в данных?',
    shortTitle: 'Убрать или исправить публикацию',
    text: ['Пришлите ссылку на запись, работу или профиль и укажите, что нужно убрать или поменять. Если ошибка в календаре, напишите название игры и события.'],
    keywords: 'убрать удалить удаление скрыть материал фото фотография работа исправить неверная дата календарь авторство жалоба',
  },
];

const feedbackLead = 'Откройте список участников чата в Telegram, найдите администратора и напишите ему в личные сообщения.';

export const helpPages: HelpPageDoc[] = [
  {
    id: 'overview',
    title: 'Начало',
    sections: [
      {
        id: 'purpose',
        title: 'Быстрые ответы',
        paragraphs: [],
      },
      {
        id: 'navigation',
        title: 'Где найти нужный раздел?',
        shortTitle: 'Навигация',
        paragraphs: [],
        subsections: [
          {
            id: 'desktop-and-mobile',
            title: 'Компьютер и телефон',
            paragraphs: [
              'На телефоне полный список разделов открывается по кнопке меню вверху. На компьютере разделы находятся в шапке сайта.',
            ],
          },
          {
            id: 'global-search',
            title: 'Поиск по всему сайту',
            paragraphs: [
              'Если вы ищете самого игрока, работу или команду бота, откройте общий поиск. Поле наверху этой страницы ищет по справке.',
            ],
            action: { label: 'Открыть поиск по сайту', openSiteSearch: true },
          },
        ],
      },
    ],
  },
  {
    id: 'sections',
    title: 'Разделы сайта',
    sections: [
      {
        id: 'archive-and-people',
        title: 'Работы и участники',
        paragraphs: [],
        bullets: pickBullets(['/media', '/users', '/characters']),
      },
      {
        id: 'chronicle',
        title: 'Новости и события',
        paragraphs: [],
        bullets: pickBullets(['/news', '/calendar', '/insights']),
      },
      {
        id: 'activities-and-tools',
        title: 'Тирлисты и бот',
        paragraphs: [],
        bullets: [
          ...pickBullets(['/tierlists', '/commands']),
          ...extraDestinations.map(entry => ({
            label: entry.label,
            to: entry.href,
            description: entry.description,
            external: !entry.internal,
          })),
        ],
      },
    ],
  },
  {
    id: 'questions',
    title: 'Вопросы и ответы',
    sections: helpQuestions.map(article => ({
      id: article.id,
      title: article.title,
      shortTitle: article.shortTitle,
      paragraphs: article.text,
      action: article.action,
    })),
  },
  {
    id: 'data',
    title: 'Профиль и данные',
    sections: helpData.map(article => ({
      id: article.id,
      title: article.title,
      paragraphs: article.text,
      action: article.action,
    })),
  },
  {
    id: 'feedback',
    title: 'Обратная связь',
    lead: feedbackLead,
    sections: feedbackTopics.map(topic => ({
      id: topic.id,
      title: topic.title,
      shortTitle: topic.shortTitle,
      paragraphs: topic.text,
    })),
  },
];

export const helpShortcuts = [
  { title: 'Изменить профиль', description: 'Имя, аватар или день рождения', to: '#profile-changes' },
  { title: 'Поделиться работой', description: 'Отправить ссылку из галереи', to: '#share-work' },
  { title: 'Узнать дату баннера', description: 'Когда он начнётся и закончится', to: '#event-dates' },
  { title: 'Отправить команду боту', description: 'Где взять команду и куда её писать', to: '#use-bot' },
] as const;

export const relatedHelpLinks: Record<HelpPageId, HelpSourceRef[]> = {
  overview: [
    { label: 'Как искать по сайту', to: '#find-on-site' },
    { label: 'Что другие видят в моём профиле', to: '#public-profiles' },
  ],
  sections: [
    { label: 'Как искать по сайту', to: '#find-on-site' },
    { label: 'Как связаны игроки и персонажи', to: '#canonical-and-player-characters' },
  ],
  questions: [
    { label: 'Открыть команды бота', to: '/commands' },
    { label: 'Откуда берутся даты событий', to: '#calendar-sources' },
    { label: 'Что другие видят в моём профиле', to: '#public-profiles' },
  ],
  data: [
    { label: 'Посмотреть каталог игроков', to: '/users' },
    { label: 'Как убрать публикацию', to: '#fix-data' },
  ],
  feedback: [
    { label: 'Что делать, если страница не открывается', to: '#page-error' },
    { label: 'Что другие видят в моём профиле', to: '#public-profiles' },
  ],
};

const pageById = new Map<HelpPageId, HelpPageDoc>(helpPages.map(page => [page.id, page]));

const anchorToPage = new Map<string, HelpPageId>();
for (const page of helpPages) {
  anchorToPage.set(page.id, page.id);
  for (const section of page.sections) {
    anchorToPage.set(section.id, page.id);
    for (const sub of section.subsections ?? []) {
      anchorToPage.set(sub.id, page.id);
    }
  }
}

export function resolveHelpRoute(hash: string): { page: HelpPageDoc; anchorId: string | null } {
  const clean = hash.replace(/^#/, '');
  if (!clean || clean === 'help-top') {
    return { page: helpPages[0], anchorId: null };
  }
  const pageId = anchorToPage.get(clean);
  if (!pageId) {
    return { page: helpPages[0], anchorId: null };
  }
  const page = pageById.get(pageId) ?? helpPages[0];
  return {
    page,
    anchorId: clean === page.id ? null : clean,
  };
}

export function getPageToc(page: HelpPageDoc): HelpTocItem[] {
  const items: HelpTocItem[] = [];
  for (const section of page.sections) {
    items.push({ id: section.id, title: section.shortTitle ?? section.title, level: 2 });
    for (const sub of section.subsections ?? []) {
      items.push({ id: sub.id, title: sub.title, level: 3 });
    }
  }
  return items;
}

function normalize(text: string) {
  return text.toLowerCase().replaceAll('ё', 'е').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

function indexTopics(
  topics: ReadonlyArray<{ id: string; title: string; text: string[]; keywords: string }>,
  category: string,
): HelpResult[] {
  return topics.map(({ id, title, text, keywords }) => ({
    title,
    category,
    href: '#' + id,
    preview: text[0],
    index: normalize([title, ...text, keywords].join(' ')),
  }));
}

const searchIndex: HelpResult[] = [
  {
    title: 'Профиль и данные',
    category: 'Раздел справки',
    href: '#data',
    preview: 'Что видно другим, откуда берутся сведения и что запоминает браузер.',
    index: 'данные на сайте мои личные персональные сведения приватность конфиденциальность',
  },
  ...indexTopics(helpQuestions, 'Вопросы и ответы'),
  ...indexTopics(helpData, 'Профиль и данные'),
  ...indexTopics(feedbackTopics, 'Обратная связь'),
  ...helpDestinations.map(entry => ({
    title: entry.label,
    category: 'Разделы сайта',
    href: entry.href,
    preview: entry.description,
    index: normalize(entry.label + ' ' + entry.description),
    external: !entry.internal,
  })),
  {
    title: 'Как связаться с администратором?',
    category: 'Раздел справки',
    href: '#feedback',
    preview: feedbackLead,
    index: 'обратная связь поддержка контакт связаться написать администратору телеграм telegram',
  },
];

const commonWords = new Set(['как', 'где', 'что', 'мой', 'свой', 'можно', 'ли', 'мне', 'я', 'на', 'в', 'у', 'по', 'или', 'и', 'с', 'для', 'из']);
const wordVariants = [
  [/^(поменя|измен|исправ|смен)/, 'измен'],
  [/^(аватар|ав[ау]$)/, 'аватар'],
  [/^(админ)/, 'админ'],
  [/^(удал|убра|убер|скры)/, 'убрать'],
  [/^работ(?:а|у|ы|е|ой|ам|ами|ах)?$/, 'работа'],
  [/^(найти|нахож|искать|поиск)/, 'поиск'],
  [/^(нач|конец|законч|заканчив)/, 'срок'],
  [/^(день|дне[мй])$/, 'день'],
  [/^(др$|рожден)/, 'рождения'],
] as const;

function searchWords(value: string) {
  return normalize(value).split(' ').filter(word => word && !commonWords.has(word))
    .map(word => wordVariants.find(([pattern]) => pattern.test(word))?.[1] ?? word);
}

const entries = searchIndex.map(item => ({
  item,
  terms: searchWords(item.index),
  titleTerms: searchWords(item.title),
}));

export function findHelpResults(query: string): HelpResult[] {
  const term = normalize(query);
  const words = searchWords(term);
  if (term.length < 2 || !words.length) return [];
  return entries
    .filter(({ terms }) => words.every(word => terms.some(candidate => candidate.startsWith(word))))
    .map(({ item, titleTerms }) => {
      const title = normalize(item.title);
      const titleMatches = words.filter(word => titleTerms.some(candidate => candidate.startsWith(word)));
      const exactTitle = title === term ? 10 : 0;
      return { item, score: exactTitle + titleMatches.length * 3 + Number(item.href.startsWith('#')) };
    })
    .sort((a, b) => b.score - a.score)
    .map(({ item }) => item);
}
