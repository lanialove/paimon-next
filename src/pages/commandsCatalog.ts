import type { BotCommand, BotCommandCategory } from '../data/types';

export type CommandFilter = 'all' | BotCommandCategory;

export function commandMatches(command: BotCommand, query: string) {
  const term = query.trim().toLocaleLowerCase('ru');
  if (!term) return true;
  return [command.name, command.title, command.arguments ?? '', command.description]
    .join('\n').toLocaleLowerCase('ru').includes(term);
}

export function visibleCommands(commands: BotCommand[], query: string, category: CommandFilter) {
  return commands.filter(command => (category === 'all' || command.category === category) && commandMatches(command, query));
}
