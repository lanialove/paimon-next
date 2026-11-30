import { expect, it } from 'vitest';
import { botCommandCategories, botCommands } from '../data/botCommands';
import { mockRepository } from '../data/mockRepository';
import { commandMatches, visibleCommands } from './commandsCatalog';

const participantNames = [
  '/sub', '/unsuball', '/tag', '/all', '/unsub', '/mysub', '/tagstats', '/addtag',
  '/card', '/setprimary', '/editcharacter', '/editcard', '/updateme', '/newcharacter', '/mycharrequests', '/mycardrequest',
  '/mygames', '/assist', '/helper', '/setbirthday', '/mybirthday', '/deletebirthday', '/language',
];

it('lists the 23 participant commands in reference order', async () => {
  const commands = await mockRepository.listBotCommands();

  expect(commands.map(command => command.name)).toEqual(participantNames);
  expect(commands.filter(command => command.category === 'tags')).toHaveLength(8);
  expect(commands.filter(command => command.category === 'profile')).toHaveLength(8);
  expect(commands.filter(command => command.category === 'games')).toHaveLength(7);
  expect(commands.some(command => command.name === '/rename' || command.name === '/cancel')).toBe(false);
  expect(commands.find(command => command.name === '/sub')?.arguments).toBe('<тег>');
  expect(commands.find(command => command.name === '/card')?.arguments).toBe('[@username]');
  expect(commands.find(command => command.name === '/addtag')?.arguments).toBe('<тег> <алиас>');
  expect(commands.find(command => command.name === '/setbirthday')?.arguments).toBe('<ДД.ММ>');
  expect(commands.find(command => command.name === '/language')?.arguments).toBe('<RU|EN>');
  expect(commands.find(command => command.name === '/unsuball')?.arguments).toBeUndefined();
  expect(botCommands).toHaveLength(23);
});

it('searches names, arguments and descriptions with or without a leading slash', () => {
  expect(visibleCommands(botCommands, '/sub', 'all').map(command => command.name)).toEqual(['/sub']);
  expect(visibleCommands(botCommands, 'sub', 'all').map(command => command.name)).toEqual(['/sub', '/unsuball', '/unsub', '/mysub']);
  expect(visibleCommands(botCommands, 'SUB', 'all').some(command => command.name === '/sub')).toBe(true);
  expect(visibleCommands(botCommands, 'алиас', 'all').map(command => command.name)).toEqual(['/addtag']);
  expect(visibleCommands(botCommands, 'день рождения', 'all').map(command => command.name)).toEqual([
    '/setbirthday', '/mybirthday', '/deletebirthday',
  ]);
});

it('applies the category together with the query', () => {
  expect(visibleCommands(botCommands, 'день рождения', 'games').map(command => command.name)).toEqual([
    '/setbirthday', '/mybirthday', '/deletebirthday',
  ]);
  expect(visibleCommands(botCommands, 'день рождения', 'tags')).toEqual([]);
  expect(visibleCommands(botCommands, 'sub', 'profile')).toEqual([]);
  expect(visibleCommands(botCommands, 'алиас для тега', 'tags').map(command => command.name)).toEqual(['/addtag']);
  expect(commandMatches(botCommands[0], '  /Sub  ')).toBe(true);
});

it('describes the three groups without attaching counts', () => {
  expect(botCommandCategories.map(group => [group.label, group.summary])).toEqual([
    ['Теги и подписки', 'Посмотреть теги, подписаться на уведомления или позвать подписчиков.'],
    ['Профиль и персонажи', 'Открыть карточку игрока и управлять своими персонажами.'],
    ['Игры, дни рождения и язык', 'Попросить помощи в игре, указать день рождения или сменить язык ответов.'],
  ]);
});

it('provides a reply for every command and a concrete value for every argument', () => {
  for (const command of botCommands) {
    expect(command.example.reply.trim()).not.toBe('');
    expect(Boolean(command.example.value)).toBe(Boolean(command.arguments));
  }
});
