import { useEffect, useState } from 'react';
import { repository } from '../data/repository';

// A role can have a game and catalogId without a public character page.
// Validate against one shared index, never one detail request per role.
export function usePublicCharacters(enabled: boolean) {
  const [ids, setIds] = useState<ReadonlySet<string>>();
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    repository.listCharacterCatalog().then(characters => {
      if (active) setIds(new Set(characters.map(character => character.id)));
    }).catch(() => { /* Keep the role and owner accessible without optional links. */ });
    return () => { active = false; };
  }, [enabled]);
  return ids;
}
