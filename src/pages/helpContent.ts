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
  lead: string;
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
  '/media': 'Рисунки, скриншоты и видео участников. Откройте работу, чтобы увидеть автора и теги.',
  '/users': 'Участники чата. В профиле собраны игры, персонажи и работы, если они опубликованы.',
  '/characters': 'Общий каталог игровых персонажей. Откройте героя, чтобы увидеть день рождения, владельцев и связанные материалы.',
  '/tierlists': 'Публичные рейтинги участников. В раскладке доступны фильтры, описания тиров и скачивание PNG.',
  '/calendar': 'Баннеры, игровые события и дни рождения. Выберите игру и откройте событие, чтобы увидеть даты.',
  '/news': 'Объявления и обновления Paimon. На главной видны свежие записи, в ленте доступны предыдущие.',
  '/insights': 'Слова из истории Telegram-чата и связи между ними. Выберите период, чтобы сравнить темы.',
  '/commands': 'Команды Паймон с примерами. Найдите нужную, скопируйте и отправьте в Telegram-чат.',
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
    text: ['Откройте поиск по сайту в навигации. Введите имя игрока, название, тег или команду. Если совпадений много, оставьте только нужный тип результатов. На компьютере поиск открывается и через Ctrl+K или ⌘K.'],
    keywords: 'найти человека ник имя поиск хоткей горячие клавиши',
    action: { label: 'Открыть поиск по сайту', openSiteSearch: true } as HelpAction,
  },
  {
    id: 'share-work',
    title: 'Как поделиться работой из галереи?',
    shortTitle: 'Поделиться работой',
    text: ['Откройте нужную работу и скопируйте адрес из строки браузера. По этой ссылке откроется тот же материал. Чтобы перейти к похожим работам, выберите тег в просмотрщике.'],
    keywords: 'арт картинка рисунок фото видео ссылка автор поделиться отправить скопировать',
    action: { label: 'Открыть галерею', to: '/media' } as HelpAction,
  },
  {
    id: 'canonical-and-player-characters',
    title: 'Чем игровой персонаж отличается от карточки роли?',
    shortTitle: 'Персонажи и карточки',
    text: ['В каталоге у каждого игрового героя одна общая страница с датой рождения и игровыми свойствами. Карточка роли принадлежит участнику сообщества: у неё может быть своё имя, история и должность. У одного героя может быть несколько таких карточек.'],
    keywords: 'персонаж канонический карточка роль игрок владелец фурина фокалорс разница',
    action: { label: 'Открыть каталог персонажей', to: '/characters' } as HelpAction,
  },
  {
    id: 'event-dates',
    title: 'Где посмотреть даты баннера или события?',
    shortTitle: 'Даты баннеров и событий',
    text: ['Откройте календарь, выберите игру и нажмите на событие. В деталях видны даты и время, если источник их передал. Переключатель «Список» и «Шкала» меняет вид календаря: в списке удобнее читать карточки, на шкале — сравнивать даты.'],
    keywords: 'конец начало срок молитва ивент геншин genshin хонкай honkai zzz расписание когда закончится баннер стрим',
    action: { label: 'Открыть календарь', to: '/calendar' } as HelpAction,
  },
  {
    id: 'use-bot',
    title: 'Где вводить команды Паймон?',
    shortTitle: 'Команды Паймон',
    text: ['В справочнике откройте пример, чтобы увидеть команду и порядок аргументов. Скопируйте команду и отправьте её в Telegram-чат сообщества. На сайте можно посмотреть, как команда выглядит в переписке.'],
    keywords: 'бот телеграм telegram slash команда подписка уведомления sub',
    action: { label: 'Перейти к командам', to: '/commands' } as HelpAction,
  },
  {
    id: 'read-chat-map',
    title: 'Как читать Карту чата?',
    shortTitle: 'Карта чата',
    text: ['Выберите период и нажмите на слово. В панели откроются его частота и ближайшие связи. Толщина линии показывает силу связи между словами, а при наведении на связь виден счётчик общих сообщений.'],
    keywords: 'граф чат статистика анализ переписки темы слова кластеры',
    action: { label: 'Открыть Карту чата', to: '/insights' } as HelpAction,
  },
  {
    id: 'profile-changes',
    title: 'Как исправить свой профиль или убрать материал?',
    shortTitle: 'Исправление профиля',
    text: ['Напишите администратору сообщества в Telegram. Приложите ссылку на профиль или публикацию и скажите, что нужно изменить: имя, аватар, день рождения или подпись. Если хотите убрать работу, приложите ссылку на неё.'],
    keywords: 'изменить правка исправление день рождения др данные удалить удаление скрыть приватность авторство жалоба фотография смена аватарки',
    action: { label: 'Как обратиться', to: '#feedback' } as HelpAction,
  },
  {
    id: 'page-error',
    title: 'Что делать, если страница не открывается?',
    shortTitle: 'Ошибки страниц',
    text: ['Обновите страницу или нажмите «Повторить», если кнопка доступна. Если проблема повторится, скопируйте адрес страницы и запишите, после какого действия она возникла. Эти сведения помогут разобраться в сбое.'],
    keywords: 'ошибка баг сбой сломалось не работает загрузка не грузится поддержка помощь',
    action: { label: 'Как сообщить об ошибке', to: '#feedback' } as HelpAction,
  },
];

export const helpData = [
  {
    id: 'public-profiles',
    title: 'Что видно в моём профиле?',
    text: [
      'В каталоге игроки видны под именами и аватарами, с которыми опубликованы их профили. В профиле могут отображаться описание, игры, персонажи, день рождения и связанные работы. Опубликованные дни рождения также видны в календаре.',
      'У материала в галерее или новости может быть указан автор. Если публикация связана с профилем, по имени автора можно перейти на его страницу.',
    ],
    keywords: 'публичные личные персональные данные аватар ник день рождения др медиа авторство',
    action: { label: 'Как попросить исправление', to: '#feedback' } as HelpAction,
  },
  {
    id: 'chat-source',
    title: 'Данные Карты чата',
    text: ['Карта основана на выгрузке переписки сообщества. Она показывает сводные числа за выбранный период: частоту слов и то, как часто они встречались вместе. В графе собраны самые заметные слова из выгрузки.'],
    keywords: 'телеграм telegram архив чата история сообщения данные граф статистика',
    action: { label: 'Перейти к Карте чата', to: '/insights' } as HelpAction,
  },
  {
    id: 'browser-storage',
    title: 'Поиск и настройки браузера',
    text: [
      'Поиск по этой справке работает прямо в браузере. Общий поиск отправляет запросы от двух символов на сервер Paimon, чтобы найти материалы и игроков. Недавние запросы сохраняются в этом браузере. Чтобы убрать их из списка, откройте общий поиск с пустым полем и нажмите «Очистить историю».',
      'В браузере также хранятся отметки «Нравится» и «Избранное», громкость и состояние звука видео. Выбранный на компьютере вид календаря сохраняется в cookie. Если очистить данные сайта в настройках браузера, эти настройки и отметки сбросятся.',
    ],
    keywords: 'удалить очистить историю запросы локально кеш cookies куки избранное лайк конфиденциальность',
    action: { label: 'Открыть поиск по сайту', openSiteSearch: true } as HelpAction,
  },
  {
    id: 'calendar-sources',
    title: 'Источники календаря',
    text: ['Игровые даты, баннеры и часть изображений загружаются из внешних игровых источников. Записи сообщества, включая дни рождения игроков, приходят с сервера Paimon. Если игровая дата выглядит неверно, укажите игру, событие и дату в обращении.'],
    keywords: 'внешние сервисы ленты откуда дата время баннер ивенты данные календаря',
    action: { label: 'Открыть календарь', to: '/calendar' } as HelpAction,
  },
];

export const helpPages: HelpPageDoc[] = [
  {
    id: 'overview',
    title: 'Начало',
    lead: 'Найдите ответ о сайте, профиле или командах бота.',
    sections: [
      {
        id: 'purpose',
        title: 'Быстрые ответы',
        paragraphs: [],
      },
      {
        id: 'navigation',
        title: 'Как устроена навигация',
        shortTitle: 'Навигация',
        paragraphs: [],
        subsections: [
          {
            id: 'desktop-and-mobile',
            title: 'Компьютер и телефон',
            paragraphs: [
              'На компьютере разделы сайта находятся в верхней панели. На телефоне основные разделы доступны снизу, а полный список открывается кнопкой меню наверху.',
            ],
          },
          {
            id: 'global-search',
            title: 'Быстрый поиск по сайту',
            paragraphs: [
              'Чтобы найти игрока, работу или команду, откройте поиск в меню сайта. На компьютере можно нажать Ctrl+K или ⌘K.',
            ],
            action: { label: 'Открыть поиск по сайту', openSiteSearch: true },
          },
        ],
      },
    ],
  },
  {
    id: 'sections',
    title: 'Путеводитель по сайту',
    lead: 'Где смотреть работы, следить за игровыми событиями и читать о жизни чата.',
    sections: [
      {
        id: 'archive-and-people',
        title: 'Архив и участники',
        paragraphs: [
          'Публикации сообщества и профили участников связаны между собой: из работы в галерее можно перейти к автору, а из профиля — к его персонажам и публикациям.',
        ],
        bullets: pickBullets(['/media', '/users', '/characters']),
      },
      {
        id: 'chronicle',
        title: 'Летопись и события',
        paragraphs: [
          'Разделы с новостями сообщества, расписанием игровых версий и анализом тем из переписки.',
        ],
        bullets: pickBullets(['/news', '/calendar', '/insights']),
      },
      {
        id: 'activities-and-tools',
        title: 'Активности и справочники',
        paragraphs: [
          'Рейтинги участников и команды Telegram-бота Паймон.',
        ],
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
    title: 'Частые вопросы',
    lead: 'Как найти нужное, поделиться работой или проверить дату события.',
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
    lead: 'Что видно другим посетителям, откуда берутся сведения и что запоминает ваш браузер.',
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
    lead: 'Напишите администратору сообщества в личные сообщения в Telegram. Выберите администратора из списка участников чата.',
    sections: [
      {
        id: 'report-bug',
        title: 'Сообщить об ошибке',
        paragraphs: [
          'Пришлите ссылку на страницу, название браузера и шаги, после которых возникла ошибка. Если можно, приложите скриншот.',
        ],
      },
      {
        id: 'fix-data',
        title: 'Исправить данные или убрать материал',
        shortTitle: 'Исправить данные',
        paragraphs: [
          'Пришлите ссылку на профиль, событие или публикацию и укажите, что нужно изменить или убрать.',
        ],
      },
    ],
  },
];

export const helpShortcuts = [
  { title: 'Изменить профиль', description: 'Имя, аватар или день рождения', to: '#profile-changes' },
  { title: 'Поделиться работой', description: 'Прямая ссылка из галереи', to: '#share-work' },
  { title: 'Узнать дату баннера', description: 'Расписание игровых событий', to: '#event-dates' },
  { title: 'Воспользоваться ботом', description: 'Команды для Telegram', to: '#use-bot' },
] as const;

export const relatedHelpLinks: Record<HelpPageId, HelpSourceRef[]> = {
  overview: [
    { label: 'Как искать по сайту', to: '#find-on-site' },
    { label: 'Что видно в моём профиле', to: '#public-profiles' },
  ],
  sections: [
    { label: 'Как искать по сайту', to: '#find-on-site' },
    { label: 'Как связаны игроки и персонажи', to: '#canonical-and-player-characters' },
  ],
  questions: [
    { label: 'Справочник команд бота', to: '/commands' },
    { label: 'Откуда берутся даты событий', to: '#calendar-sources' },
    { label: 'Что видно в моём профиле', to: '#public-profiles' },
  ],
  data: [
    { label: 'Посмотреть каталог игроков', to: '/users' },
    { label: 'Попросить исправить данные', to: '#fix-data' },
  ],
  feedback: [
    { label: 'Что делать, если страница не открывается', to: '#page-error' },
    { label: 'Что видно в моём профиле', to: '#public-profiles' },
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

function indexQuestions(): HelpResult[] {
  return helpQuestions.map(({ id, title, text, keywords }) => ({
    title,
    category: 'Частые вопросы',
    href: '#' + id,
    preview: text[0],
    index: normalize([title, ...text, keywords].join(' ')),
  }));
}

function indexData(): HelpResult[] {
  return helpData.map(({ id, title, text, keywords }) => ({
    title,
    category: 'Профиль и данные',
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
  ...indexQuestions(),
  ...indexData(),
  ...helpDestinations.map(entry => ({
    title: entry.label,
    category: 'Разделы сайта',
    href: entry.href,
    preview: entry.description,
    index: normalize(entry.label + ' ' + entry.description),
    external: !entry.internal,
  })),
  {
    title: 'Сообщить об ошибке',
    category: 'Обратная связь',
    href: '#report-bug',
    preview: 'Пришлите администратору ссылку на страницу и опишите, что произошло.',
    index: 'обратная связь поддержка контакт написать администратору сообщить об ошибке ошибка баг сбой проблема',
  },
];

const commonWords = new Set(['как', 'где', 'что', 'мой', 'свой', 'можно', 'ли', 'мне', 'на', 'в', 'у', 'по', 'или', 'и', 'с', 'для', 'из']);
const wordVariants = [
  [/^(поменя|измен|исправ|смен)/, 'измен'],
  [/^(аватар|ав[ау]$)/, 'аватар'],
  [/^(удал|убра|убер|скры)/, 'убрать'],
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
