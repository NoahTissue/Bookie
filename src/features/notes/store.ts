// Notes for extension pages, which share the background's IndexedDB.
import { idbDelete, idbList, idbPut, type Deck, type Note } from '../../core/idb';

export const notesApi = {
  list: (courseKey?: string): Promise<Note[]> => idbList<Note>('notes', courseKey),
  put: (note: Note): Promise<void> => idbPut('notes', note),
  remove: (id: string): Promise<void> => idbDelete('notes', id),
};

export const decksApi = {
  list: (courseKey?: string): Promise<Deck[]> => idbList<Deck>('decks', courseKey),
  put: (deck: Deck): Promise<void> => idbPut('decks', deck),
};
