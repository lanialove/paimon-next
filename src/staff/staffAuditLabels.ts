const ACTIONS: Record<string, string> = {
  create: 'Создание', update: 'Изменение', delete: 'Удаление', restore: 'Восстановление',
  activate: 'Включение', deactivate: 'Отключение', cancel: 'Отмена', restart: 'Перезапуск',
  calculate: 'Расчёт', login: 'Вход', logout: 'Выход', sync: 'Синхронизация',
  show: 'Показ', hide: 'Скрытие', bulk_update: 'Массовое изменение',
  assign: 'Назначение', unassign: 'Снятие назначения',
};

const ENTITIES: Record<string, string> = {
  calendar_event: 'Стрим', user: 'Игрок', user_title: 'Титул', character: 'Карточка персонажа',
  position: 'Должность', tag: 'Тег', tag_alias: 'Алиас', character_affiliation: 'Принадлежность роли',
  affiliation: 'Принадлежность', game_mode: 'Режим помощи', helper: 'Помогатор', help_request: 'Заявка',
  wish_event: 'Молитвы', wish_reward_rule: 'Правило наград', wish_banner: 'Баннер молитв',
  wish_item: 'Предмет молитв', game: 'Игра', news: 'Новость', media: 'Медиа', tier_list: 'Тирлист',
  character_catalog: 'Канонический персонаж', staff_account: 'Рабочий аккаунт',
  tag_usage: 'Медиа', tierlist_catalog: 'Каталог персонажей',
};

const fallback = (value: string) => value.replaceAll('_', ' ');
export const staffActionLabel = (value: string) => ACTIONS[value] ?? fallback(value);
export const staffEntityLabel = (value: string) => ENTITIES[value] ?? fallback(value);
