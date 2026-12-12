// Notes for content scripts: their IndexedDB would belong to the LMS's origin, so every read
// and write goes through the background. Extension pages use ./store instead.
import type { Deck, Note } from '../../core/idb';
import { send } from '../../core/messages';

export const notesApi = {
  list: (courseKey?: string): Promise<Note[]> => send<Note[]>({ type: 'notes:list', courseKey }),
  put: (note: Note): Promise<void> => send<void>({ type: 'notes:put', note }),
  remove: (id: string): Promise<void> => send<void>({ type: 'notes:delete', id }),
};

export const decksApi = {
  list: (courseKey?: string): Promise<Deck[]> => send<Deck[]>({ type: 'decks:list', courseKey }),
  put: (deck: Deck): Promise<void> => send<void>({ type: 'decks:put', deck }),
};
