import { describe, expect, it } from 'vitest';
import { staffActionLabel, staffEntityLabel } from './staffAuditLabels';

describe('staff audit labels', () => {
  it('localizes all moderation-specific actions and entities', () => {
    expect(staffActionLabel('show')).toBe('Показ');
    expect(staffActionLabel('hide')).toBe('Скрытие');
    expect(staffActionLabel('bulk_update')).toBe('Массовое изменение');
    expect(staffActionLabel('assign')).toBe('Назначение');
    expect(staffEntityLabel('tag_usage')).toBe('Медиа');
    expect(staffEntityLabel('tierlist_catalog')).toBe('Каталог персонажей');
    expect(staffEntityLabel('staff_account')).toBe('Рабочий аккаунт');
  });

  it('keeps a readable fallback for new values', () => {
    expect(staffActionLabel('custom_action')).toBe('custom action');
    expect(staffEntityLabel('custom_entity')).toBe('custom entity');
  });
});
