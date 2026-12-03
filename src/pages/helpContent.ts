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
}

export interface HelpSubsection {
  id: string;
  title: string;
  paragraphs: string[];
  sources?: HelpSourceRef[];
  action?: HelpAction;
}

export interface HelpSection {
  id: string;
  title: string;
  shortTitle?: string;
  paragraphs: string[];
  bullets?: HelpInlineLink[];
  sources?: HelpSourceRef[];
  action?: HelpAction;
  subsections?: HelpSubsection[];
}

export interface HelpPageDoc {
  id: HelpPageId;
  title: string;
  lead: string;
  relatedLabel?: string;
  relatedSources?: HelpSourceRef[];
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
    sources: [{ label: '/media', to: '/media' }],
    action: { label: 'Открыть галерею', to: '/media' } as HelpAction,
  },
  {
    id: 'canonical-and-player-characters',
    title: 'Чем канонический персонаж отличается от карточки игрока?',
    shortTitle: 'Персонажи и карточки',
    text: ['Каноническая страница описывает одного игрового героя: игру, день рождения и общие свойства. Карточка игрока содержит выбранное имя, историю и должность конкретного участника. Они связаны между собой, но не объединяют разных владельцев в одну роль.'],
    keywords: 'персонаж канонический карточка роль игрок владелец фурина фокалорс разница',
    sources: [{ label: '/characters', to: '/characters' }, { label: '/users', to: '/users' }],
    action: { label: 'Открыть каталог персонажей', to: '/characters' } as HelpAction,
  },
  {
    id: 'event-dates',
    title: 'Где посмотреть даты баннера или события?',
    shortTitle: 'Даты баннеров и событий',
    text: ['Откройте календарь, выберите игру и нажмите на событие. В деталях видны даты и время, если источник их передал. Переключатель «Список» и «Шкала» меняет вид календаря: в списке удобнее читать карточки, на шкале — сравнивать даты.'],
    keywords: 'конец начало срок молитва ивент геншин genshin хонкай honkai zzz расписание когда закончится баннер стрим',
    sources: [{ label: '/calendar', to: '/calendar' }],
    action: { label: 'Открыть календарь', to: '/calendar' } as HelpAction,
  },
  {
    id: 'use-bot',
    title: 'Где вводить команды Паймон?',
    shortTitle: 'Команды Паймон',
    text: ['В справочнике откройте пример, чтобы увидеть команду и порядок аргументов. Скопируйте команду и отправьте её в Telegram-чат сообщества. На сайте можно посмотреть, как команда выглядит в переписке.'],
    keywords: 'бот телеграм telegram slash команда подписка уведомления sub',
    sources: [{ label: '/commands', to: '/commands' }],
    action: { label: 'Перейти к командам', to: '/commands' } as HelpAction,
  },
  {
    id: 'read-chat-map',
    title: 'Как читать Карту чата?',
    shortTitle: 'Карта чата',
    text: ['Выберите период и нажмите на слово. В панели откроются его частота и ближайшие связи. Толщина линии показывает силу связи между словами, а при наведении на связь виден счётчик общих сообщений.'],
    keywords: 'граф чат статистика анализ переписки темы слова кластеры',
    sources: [{ label: '/insights', to: '/insights' }],
    action: { label: 'Открыть Карту чата', to: '/insights' } as HelpAction,
  },
  {
    id: 'profile-changes',
    title: 'Как исправить свой профиль или убрать материал?',
    shortTitle: 'Исправление профиля',
    text: ['Напишите администратору сообщества в личные сообщения в Telegram. Приложите ссылку на профиль или публикацию и укажите, какое имя, дату, аватар или подпись нужно исправить, либо какой материал вы просите убрать.'],
    keywords: 'изменить день рождения др данные удалить удаление скрыть приватность авторство жалоба фотография',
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
    title: 'Профили и публикации',
    text: [
      'В каталоге игроки видны под именами и аватарами, с которыми опубликованы их профили. В профиле могут отображаться описание, игры, персонажи, день рождения и связанные работы. Опубликованные дни рождения также видны в календаре.',
      'У материала в галерее или новости может быть указан автор. Если публикация связана с профилем, по имени автора можно перейти на его страницу.',
    ],
    keywords: 'публичные личные персональные данные аватар ник день рождения др медиа авторство',
    sources: [{ label: '/users', to: '/users' }, { label: '/media', to: '/media' }],
    action: { label: 'Как попросить исправление', to: '#feedback' } as HelpAction,
  },
  {
    id: 'chat-source',
    title: 'Данные Карты чата',
    text: ['Карта основана на выгрузке переписки сообщества. Она показывает сводные числа за выбранный период: частоту слов и то, как часто они встречались вместе. В графе собраны самые заметные слова из выгрузки.'],
    keywords: 'телеграм telegram архив чата история сообщения данные граф статистика',
    sources: [{ label: '/insights', to: '/insights' }],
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
    sources: [{ label: '/calendar', to: '/calendar' }],
    action: { label: 'Открыть календарь', to: '/calendar' } as HelpAction,
  },
];

export const helpPages: HelpPageDoc[] = [
  {
    id: 'overview',
    title: 'Обзор',
    lead: 'Как устроен сайт Paimon, где искать разделы, вводить команды бота и какие данные видны другим.',
    relatedLabel: 'Основные разделы сайта',
    relatedSources: [
      { label: 'Галерея', to: '/media' },
      { label: 'Игроки', to: '/users' },
      { label: 'Персонажи', to: '/characters' },
      { label: 'Календарь', to: '/calendar' },
      { label: 'Команды бота', to: '/commands' },
    ],
    sections: [
      {
        id: 'purpose',
        title: 'Назначение и разделы справки',
        shortTitle: 'Назначение',
        paragraphs: [
          'Paimon объединяет материалы Telegram-сообщества HoYoverse: галерею работ участников, профили игроков, общий каталог игровых персонажей, календарь баннеров и событий, новости, карту чата и справочник команд бота.',
          'В этой справке собраны путеводитель по разделам, ответы на частые вопросы, описание публичных данных и контакты для правок.',
        ],
        bullets: [
          {
            label: 'Разделы сайта',
            to: '#sections',
            description: 'Где смотреть работы, отслеживать события и читать о жизни чата.',
          },
          {
            label: 'Частые вопросы',
            to: '#questions',
            description: 'Поиск, обмен ссылками, отличия персонажей, даты баннеров и команды бота.',
          },
          {
            label: 'Данные на сайте',
            to: '#data',
            description: 'Что видно другим посетителям, откуда берутся сведения и что хранит браузер.',
          },
          {
            label: 'Обратная связь',
            to: '#feedback',
            description: 'Как сообщить об ошибке или попросить исправить публикацию.',
          },
        ],
      },
      {
        id: 'navigation',
        title: 'Как устроена навигация',
        shortTitle: 'Навигация',
        paragraphs: [
          'Интерфейс подстраивается под ширину экрана, сохраняя быстрый доступ ко всем основным разделам.',
        ],
        subsections: [
          {
            id: 'desktop-and-mobile',
            title: 'Компьютер и телефон',
            paragraphs: [
              'На компьютере верхняя панель разделена на плавающие пилюли: слева логотип для возврата на главную, в центре разделы и выпадающие группы «Участники», «Летопись» и «Активности», справа команды бота, справка, поиск и вход.',
              'На телефоне внизу закреплена короткая панель с четырьмя основными разделами и кнопкой поиска, а полный список страниц и меню профиля открываются по кнопке вверху экрана.',
            ],
          },
          {
            id: 'global-search',
            title: 'Быстрый поиск по сайту',
            paragraphs: [
              'Общий поиск индексирует разделы, работы галереи, теги, игроков, персонажей и команды Паймон. На компьютере его можно открыть сочетанием Ctrl+K или ⌘K.',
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
    lead: 'Где смотреть работы, следить за игровыми событиями и читать о жизни чата.',
    relatedLabel: 'Все переходы',
    relatedSources: helpDestinations.map(entry => ({
      label: entry.label,
      to: entry.href,
      external: !entry.internal,
    })),
    sections: [
      {
        id: 'archive-and-people',
        title: 'Архив и участники',
        paragraphs: [
          'Публикации сообщества и профили участников связаны между собой: из работы в галерее можно перейти к автору, а из профиля — к его персонажам и публикациям.',
        ],
        bullets: pickBullets(['/media', '/users', '/characters']),
        sources: [
          { label: '/media', to: '/media' },
          { label: '/users', to: '/users' },
          { label: '/characters', to: '/characters' },
        ],
      },
      {
        id: 'chronicle',
        title: 'Летопись и события',
        paragraphs: [
          'Разделы с новостями сообщества, расписанием игровых версий и анализом тем из переписки.',
        ],
        bullets: pickBullets(['/news', '/calendar', '/insights']),
        sources: [
          { label: '/news', to: '/news' },
          { label: '/calendar', to: '/calendar' },
          { label: '/insights', to: '/insights' },
        ],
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
          })),
        ],
        sources: [
          { label: '/tierlists', to: '/tierlists' },
          { label: '/commands', to: '/commands' },
        ],
      },
    ],
  },
  {
    id: 'questions',
    title: 'Частые вопросы',
    lead: 'Практические ответы по поиску, ссылкам, персонажам, календарю и командам Паймон.',
    sections: helpQuestions.map(article => ({
      id: article.id,
      title: article.title,
      shortTitle: article.shortTitle,
      paragraphs: article.text,
      sources: article.sources,
      action: article.action,
    })),
  },
  {
    id: 'data',
    title: 'Данные на сайте',
    lead: 'Что видно другим посетителям, откуда берутся сведения и что запоминает ваш браузер.',
    sections: helpData.map(article => ({
      id: article.id,
      title: article.title,
      paragraphs: article.text,
      sources: article.sources,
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
        sources: [{ label: '/users', to: '/users' }, { label: '/media', to: '/media' }],
      },
    ],
  },
];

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
    index: normalize([title, ...text, keywords].join(' ')),
  }));
}

function indexData(): HelpResult[] {
  return helpData.map(({ id, title, text, keywords }) => ({
    title,
    category: 'Данные на сайте',
    href: '#' + id,
    index: normalize([title, ...text, keywords].join(' ')),
  }));
}

const searchIndex: HelpResult[] = [
  {
    title: 'Обзор справки',
    category: 'Навигация',
    href: '#overview',
    index: normalize('обзор справки назначение навигация поиск по сайту'),
  },
  {
    title: 'Данные на сайте',
    category: 'Обзор данных',
    href: '#data',
    index: 'данные на сайте мои личные персональные сведения приватность конфиденциальность',
  },
  ...indexQuestions(),
  ...indexData(),
  ...helpDestinations.map(entry => ({
    title: entry.label,
    category: 'Разделы сайта',
    href: entry.href,
    index: normalize(entry.label + ' ' + entry.description),
    external: !entry.internal,
  })),
  {
    title: 'Обратная связь',
    category: 'Помощь сообщества',
    href: '#feedback',
    index: 'обратная связь написать администратору сообщить об ошибке жалоба исправить убрать материал личные данные',
  },
];

export function findHelpResults(query: string): HelpResult[] {
  const term = normalize(query);
  if (term.length < 2) return [];
  const words = term.split(' ');
  return searchIndex
    .filter(item => words.every(word => item.index.includes(word)))
    .map(item => {
      const title = normalize(item.title);
      const priority =
        title === term
          ? 3
          : title.includes(term)
            ? 2
            : words.every(word => title.includes(word))
              ? 1
              : 0;
      return { item, priority };
    })
    .sort((a, b) => b.priority - a.priority)
    .map(({ item }) => item);
}
