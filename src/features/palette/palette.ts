import { h, icon } from '../../ui/h';
import type { InjectedIconName } from '../../ui/icons';
import { rank } from './fuzzy';

export interface Command {
  id: string;
  group: 'Courses' | 'Tasks' | 'Notes' | 'Actions' | 'Themes';
  label: string;
  hint?: string;
  icon?: InjectedIconName;
  /** CSS custom properties for the course dot (`--c-dot`) */
  dotStyle?: string;
  keywords?: string;
  run: () => void | Promise<void>;
}

const GROUP_ORDER: Command['group'][] = ['Actions', 'Courses', 'Tasks', 'Notes', 'Themes'];

/**
 * Shadow-DOM command menu. `getCommands` is called on open (and may resolve later, e.g.
 * notes from IndexedDB) so the palette never holds stale data.
 */
export class Palette {
  private overlay: HTMLDivElement | null = null;
  private commands: Command[] = [];
  private results: Command[] = [];
  private selected = 0;
  private input!: HTMLInputElement;
  private list!: HTMLUListElement;
  private previousFocus: Element | null = null;

  constructor(private root: ShadowRoot | HTMLElement, private getCommands: () => Command[] | Promise<Command[]>) {}

  get isOpen(): boolean {
    return !!this.overlay;
  }

  async open(initial = ''): Promise<void> {
    if (this.overlay) return this.input.focus();
    this.previousFocus = (this.root instanceof ShadowRoot ? (this.root.activeElement ?? document.activeElement) : this.root.ownerDocument.activeElement);
    this.input = h('input', {
      type: 'text',
      placeholder: 'Jump to a course, search tasks and notes, or run a command…',
      'aria-label': 'Command',
      role: 'combobox',
      'aria-expanded': 'true',
      'aria-controls': 'bk-palette-list',
      'aria-autocomplete': 'list',
      autocomplete: 'off',
      spellcheck: false,
      value: initial,
      oninput: () => this.filter(),
      onkeydown: (e: KeyboardEvent) => this.onKey(e),
    });
    this.list = h('ul', { class: 'palette-list', id: 'bk-palette-list', role: 'listbox', 'aria-label': 'Results' });
    this.overlay = h(
      'div',
      { class: 'overlay', onmousedown: (e: MouseEvent) => e.target === this.overlay && this.close() },
      h(
        'div',
        { class: 'palette', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Bookie command palette' },
        h('div', { class: 'palette-input' }, icon('search'), this.input, h('span', { class: 'kbd' }, 'esc')),
        this.list,
        h('div', { class: 'palette-foot' },
          h('span', null, h('span', { class: 'kbd' }, '↑'), ' ', h('span', { class: 'kbd' }, '↓'), ' to move'),
          h('span', null, h('span', { class: 'kbd' }, '↵'), ' to run'),
        ),
      ),
    );
    this.root.append(this.overlay);
    this.input.focus();
    this.commands = await this.getCommands();
    this.filter();
  }

  close(): void {
    if (!this.overlay) return; // never move focus around the page when nothing was open
    this.overlay.remove();
    this.overlay = null;
    (this.previousFocus as HTMLElement | null)?.focus?.();
  }

  toggle(): void {
    if (this.overlay) this.close();
    else void this.open();
  }

  private filter(): void {
    const q = this.input.value.trim();
    if (!q) {
      // Empty query: actions first, then a few of each group.
      const per: Record<string, number> = {};
      this.results = GROUP_ORDER.flatMap((g) =>
        this.commands.filter((c) => c.group === g && (per[g] = (per[g] ?? 0) + 1) <= (g === 'Actions' ? 8 : 5)),
      );
    } else {
      this.results = rank(this.commands, q, (c) => `${c.label} ${c.keywords ?? ''}`, 40).map((r) => r.item);
    }
    this.selected = 0;
    this.render(q);
  }

  private render(q: string): void {
    this.list.replaceChildren();
    if (!this.results.length) {
      this.list.append(h('li', { class: 'palette-group' }, q ? `Nothing matches “${q}”. Try a course name or “dark”.` : 'Loading…'));
      return;
    }
    let lastGroup = '';
    this.results.forEach((c, i) => {
      if (!q && c.group !== lastGroup) {
        this.list.append(h('li', { class: 'palette-group', role: 'presentation' }, c.group));
        lastGroup = c.group;
      }
      this.list.append(
        h(
          'li',
          {
            class: 'palette-item',
            role: 'option',
            id: `bk-opt-${i}`,
            'aria-selected': String(i === this.selected),
            onmousemove: () => this.select(i),
            onclick: () => this.run(i),
          },
          c.dotStyle ? h('span', { class: 'bk-dot', style: c.dotStyle }) : icon(c.icon ?? 'arrow-up-right'),
          h('span', { class: 'ellipsis' }, highlight(c.label, q)),
          c.hint ? h('span', { class: 'hint' }, c.hint) : null,
        ),
      );
    });
    this.input.setAttribute('aria-activedescendant', `bk-opt-${this.selected}`);
  }

  private select(i: number): void {
    if (i === this.selected) return;
    this.list.querySelector(`#bk-opt-${this.selected}`)?.setAttribute('aria-selected', 'false');
    this.selected = i;
    const el = this.list.querySelector(`#bk-opt-${i}`);
    el?.setAttribute('aria-selected', 'true');
    el?.scrollIntoView({ block: 'nearest' });
    this.input.setAttribute('aria-activedescendant', `bk-opt-${i}`);
  }

  private run(i: number): void {
    const c = this.results[i];
    if (!c) return;
    this.close();
    void c.run();
  }

  private onKey(e: KeyboardEvent): void {
    e.stopPropagation(); // keep LMS shortcuts from firing while typing
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      this.select(Math.min(this.results.length - 1, this.selected + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      this.select(Math.max(0, this.selected - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      this.run(this.selected);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      this.close();
    } else if (e.key === 'Tab') {
      e.preventDefault(); // modal: arrows move, focus stays in the input
    }
  }
}

function highlight(label: string, q: string): Node {
  const frag = document.createDocumentFragment();
  if (!q) {
    frag.append(label);
    return frag;
  }
  const idx = label.toLowerCase().indexOf(q.toLowerCase());
  if (idx < 0) {
    frag.append(label);
    return frag;
  }
  frag.append(label.slice(0, idx), h('mark', null, label.slice(idx, idx + q.length)), label.slice(idx + q.length));
  return frag;
}
