import type { BotCommand, BotCommandCategory } from './types';

export async function listBotCommands() {
  return botCommands.map(command => ({ ...command, example: { ...command.example } }));
}

// Participant commands from the public reference at murrlestia.ru/commands.
// The first two groups follow the Figma frame. Administrative commands stay on the legacy site.
export const botCommandCategories: { id: BotCommandCategory; label: string; summary: string }[] = [
  { id: 'tags', label: 'Теги и подписки', summary: 'Посмотреть теги, подписаться на уведомления или позвать подписчиков.' },
  { id: 'profile', label: 'Профиль и персонажи', summary: 'Открыть карточку игрока и управлять своими персонажами.' },
  { id: 'games', label: 'Игры, дни рождения и язык', summary: 'Попросить помощи в игре, указать день рождения или сменить язык ответов.' },
];

// The exchanges illustrate usage with sample values and paraphrased replies.
export const botCommands: BotCommand[] = [
  {
    name: '/sub', title: 'Подписаться на тег', arguments: '<тег>', category: 'tags',
    description: 'Подписаться на уведомления по тегу.',
    example: {
      value: 'геншин', reply: 'Готово! Теперь вы подписаны на уведомления по тегу «геншин».',
      hint: 'Подставьте нужный тег из списка /all.',
    },
  },
  {
    name: '/unsuball', title: 'Отписаться от всех тегов', category: 'tags',
    description: 'Отписаться от всех тегов после подтверждения.',
    example: { reply: 'Отписаться от всех тегов? Подтвердите действие.' },
  },
  {
    name: '/tag', title: 'Позвать подписчиков тега', arguments: '<теги>', category: 'tags',
    description: 'Позвать подписчиков одного или нескольких тегов.',
    example: { value: 'геншин', reply: 'Позвала подписчиков тега «геншин».', hint: 'Подставьте нужный тег из списка /all.' },
  },
  {
    name: '/all', title: 'Посмотреть доступные теги', category: 'tags',
    description: 'Показать список всех тегов.',
    example: { reply: 'Вот какие теги доступны: геншин, ивенты.' },
  },
  {
    name: '/unsub', title: 'Отписаться от одного тега', arguments: '<тег>', category: 'tags',
    description: 'Отписаться от уведомлений по тегу.',
    example: { value: 'геншин', reply: 'Подписка на тег «геншин» удалена.', hint: 'Свои подписки можно посмотреть через /mysub.' },
  },
  {
    name: '/mysub', title: 'Посмотреть свои подписки', category: 'tags',
    description: 'Показать список активных подписок.',
    example: { reply: 'Вы подписаны на теги «геншин» и «ивенты».' },
  },
  {
    name: '/tagstats', title: 'Узнать статистику тега', arguments: '<тег>', category: 'tags',
    description: 'Посмотреть статистику использования тега.',
    example: { value: 'геншин', reply: 'Тег «геншин» использовали 12 раз.', hint: 'Подставьте тег, статистику которого хотите посмотреть.' },
  },
  {
    name: '/addtag', title: 'Предложить алиас для тега', arguments: '<тег> <алиас>', category: 'tags',
    description: 'Предложить алиас для существующего тега.',
    example: {
      value: 'геншин genshin', reply: 'Приняла предложение: «genshin» как другое имя для тега «геншин».',
      hint: 'Сначала укажите существующий тег, затем его новое короткое имя.',
    },
  },
  {
    name: '/card', title: 'Открыть карточку игрока', arguments: '[@username]', category: 'profile',
    description: 'Открыть свою карточку или карточку другого игрока.',
    example: {
      value: '@luna_example', reply: 'Вот карточка игрока Луна. Основной персонаж — Линетт.',
      hint: 'Для своей карточки отправьте /card. Для чужой добавьте имя пользователя в Telegram с @.',
    },
  },
  {
    name: '/setprimary', title: 'Выбрать основного персонажа', category: 'profile',
    description: 'Выбрать основного персонажа.',
    example: { reply: 'Кого сделать основным? Выберите одного из своих персонажей.' },
  },
  {
    name: '/editcharacter', title: 'Изменить персонажа', category: 'profile',
    description: 'Отправить заявку на изменение персонажа.',
    example: { reply: 'Какого персонажа хотите изменить? Выберите его, чтобы оформить заявку.' },
  },
  {
    name: '/editcard', title: 'Изменить описание в карточке', category: 'profile',
    description: 'Отправить заявку на изменение описания игрока.',
    example: { reply: 'Пришлите новое описание для карточки, чтобы оформить заявку.' },
  },
  {
    name: '/updateme', title: 'Обновить имя пользователя', category: 'profile',
    description: 'Обновить свой Telegram username в профиле.',
    example: { reply: 'Имя пользователя в профиле обновлено: @luna_example.' },
  },
  {
    name: '/newcharacter', title: 'Добавить персонажа', category: 'profile',
    description: 'Подать заявку на создание персонажа.',
    example: { reply: 'Давайте оформим заявку на нового персонажа. Расскажите, кого хотите добавить.' },
  },
  {
    name: '/mycharrequests', title: 'Посмотреть заявки на персонажей', category: 'profile',
    description: 'Посмотреть свои заявки на персонажей.',
    example: { reply: 'Ваша заявка на добавление Линетт ещё на рассмотрении.' },
  },
  {
    name: '/mycardrequest', title: 'Посмотреть заявки на изменение карточки', category: 'profile',
    description: 'Посмотреть свои заявки на изменение карточки.',
    example: { reply: 'Ваша заявка на новое описание карточки ещё на рассмотрении.' },
  },
  {
    name: '/mygames', title: 'Выбрать свои игры', category: 'games',
    description: 'Выбрать игры, в которые вы играете.',
    example: { reply: 'Отметьте игры, в которые вы играете.' },
  },
  {
    name: '/assist', title: 'Попросить помощи в игре', category: 'games',
    description: 'Создать заявку на помощь с игровым режимом.',
    example: { reply: 'В каком игровом режиме нужна помощь? Выберите его, чтобы создать заявку.' },
  },
  {
    name: '/helper', title: 'Выбрать, в чём вы готовы помочь', category: 'games',
    description: 'Выбрать режимы, в которых вы готовы помогать.',
    example: { reply: 'Выберите игровые режимы, в которых готовы помогать другим.' },
  },
  {
    name: '/setbirthday', title: 'Указать день рождения', arguments: '<ДД.ММ>', category: 'games',
    description: 'Указать день рождения игрока.',
    example: { value: '14.03', reply: 'Запомнила: ваш день рождения 14 марта.', hint: 'Введите день и месяц через точку. Год не нужен.' },
  },
  {
    name: '/mybirthday', title: 'Проверить сохранённый день рождения', category: 'games',
    description: 'Показать сохранённый день рождения.',
    example: { reply: 'В профиле указан день рождения 14 марта.' },
  },
  {
    name: '/deletebirthday', title: 'Удалить день рождения', category: 'games',
    description: 'Удалить свой день рождения.',
    example: { reply: 'День рождения удалён из профиля.' },
  },
  {
    name: '/language', title: 'Изменить язык ответов', arguments: '<RU|EN>', category: 'games',
    description: 'Изменить язык ответов бота.',
    example: { value: 'RU', reply: 'Теперь буду отвечать на русском.', hint: 'RU — русский, EN — английский.' },
  },
];

export function commandAnchor(command: BotCommand) {
  return command.name.slice(1);
}

export function commandHref(command: BotCommand) {
  return '/commands#' + commandAnchor(command);
}
