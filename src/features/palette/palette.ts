import { h, icon } from '../../ui/h';
import type { InjectedIconName } from '../../ui/icons';
import { rank } from './fuzzy';

export interface Command {
  id: string;
  group: 'New' | 'Class' | 'Courses' | 'Tasks' | 'Notes' | 'Actions' | 'Themes';
  label: string;
  hint?: string;
  icon?: InjectedIconName;
  /** CSS custom properties for the course dot (`--c-dot`); tints the icon tile with the course color. */
  dotStyle?: string;
  /** Icon tile color (any CSS color). Defaults to the course color, then the theme accent. */
  tint?: string;
  keywords?: string;
  run: () => void | Promise<void>;
  /** Shift+Enter: preview in place instead of navigating. */
  peek?: () => void;
  /** Added to the match score, so the class you're in wins ties. */
  boost?: number;
  /** Shown only for a typed query, never in the empty state. */
  searchOnly?: boolean;
}

const GROUP_ORDER: Command['group'][] = ['New', 'Class', 'Actions', 'Courses', 'Tasks', 'Notes', 'Themes'];
const GROUP_LABEL: Partial<Record<Command['group'], string>> = { New: 'New since you last looked', Class: 'In your classes' };
const TITLE_BONUS = 15;
const EMPTY_LIMIT: Partial<Record<Command['group'], number>> = { New: 8, Actions: 8, Class: 6 };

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
  private peekHint = h('span', { hidden: true }, h('span', { class: 'kbd' }, '⇧'), h('span', { class: 'kbd' }, '↵'), ' to peek');

  constructor(private root: ShadowRoot | HTMLElement, private getCommands: () => Command[] | Promise<Command[]>) {}

  get isOpen(): boolean {
    return !!this.overlay;
  }

  async open(initial = ''): Promise<void> {
    if (this.overlay) return this.input.focus();
    this.previousFocus = (this.root instanceof ShadowRoot ? (this.root.activeElement ?? document.activeElement) : this.root.ownerDocument.activeElement);
    this.input = h('input', {
      type: 'text',
      placeholder: 'Search your classes, tasks and commands…',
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
          h('span', null, h('span', { class: 'kbd' }, '↵'), ' to open'),
          this.peekHint,
        ),
      ),
    );
    this.root.append(this.overlay);
    this.input.focus();
    this.commands = await this.getCommands();
    this.filter();
  }

  /** Re-read commands while open (class contents arrive after the palette does). */
  async refresh(): Promise<void> {
    if (!this.overlay) return;
    this.commands = await this.getCommands();
    if (this.overlay) this.filter(true);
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

  private filter(keep = false): void {
    const q = this.input.value.trim();
    const was = this.results[this.selected]?.id;
    if (!q) {
      // Empty query: actions first, then a few of each group.
      const per: Record<string, number> = {};
      this.results = GROUP_ORDER.flatMap((g) =>
        this.commands.filter((c) => c.group === g && !c.searchOnly && (per[g] = (per[g] ?? 0) + 1) <= (EMPTY_LIMIT[g] ?? 5)),
      );
    } else {
      // A match in the title beats one found only through keywords (course name, module).
      const titled = rank(this.commands, q, (c) => c.label, 400, (c) => (c.boost ?? 0) + TITLE_BONUS);
      const hit = new Set(titled.map((r) => r.item));
      const rest = rank(this.commands.filter((c) => !hit.has(c)), q, (c) => `${c.label} ${c.keywords ?? ''}`, 40, (c) => c.boost ?? 0);
      this.results = [...titled, ...rest].sort((a, b) => b.match.score - a.match.score).slice(0, 40).map((r) => r.item);
    }
    const at = keep && was ? this.results.findIndex((c) => c.id === was) : -1;
    this.selected = Math.max(0, at);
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
        this.list.append(h('li', { class: 'palette-group', role: 'presentation' }, GROUP_LABEL[c.group] ?? c.group));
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
          h('span', { class: 'palette-ic', 'aria-hidden': 'true', style: `${c.dotStyle ?? ''}${c.tint ? `;--ic:${c.tint}` : ''}` }, icon(c.icon ?? 'arrow-up-right', 16)),
          h('span', { class: 'ellipsis' }, highlight(c.label, q)),
          c.hint ? h('span', { class: 'hint' }, c.hint) : null,
          c.peek ? h('button', { type: 'button', class: 'palette-peek', tabindex: -1, 'aria-label': `Peek ${c.label}`, title: 'Peek (Shift+Enter)',
            onclick: (e: MouseEvent) => { e.stopPropagation(); this.close(); c.peek!(); } }, icon('eye', 14)) : null,
        ),
      );
    });
    this.input.setAttribute('aria-activedescendant', `bk-opt-${this.selected}`);
    this.peekHint.hidden = !this.results[this.selected]?.peek;
  }

  private select(i: number): void {
    if (i === this.selected) return;
    this.list.querySelector(`#bk-opt-${this.selected}`)?.setAttribute('aria-selected', 'false');
    this.selected = i;
    const el = this.list.querySelector(`#bk-opt-${i}`);
    el?.setAttribute('aria-selected', 'true');
    el?.scrollIntoView({ block: 'nearest' });
    this.input.setAttribute('aria-activedescendant', `bk-opt-${i}`);
    this.peekHint.hidden = !this.results[i]?.peek;
  }

  private run(i: number, peek = false): void {
    const c = this.results[i];
    if (!c) return;
    this.close();
    if (peek && c.peek) c.peek();
    else void c.run();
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
      this.run(this.selected, e.shiftKey);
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
