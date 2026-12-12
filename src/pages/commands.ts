import { getSettings, listCustomThemes, snapshotsItem } from '../core/storage';
import { resetTimer, toggleDarkMode, toggleTimer, useTheme } from '../features/focus/controller';
import type { Command } from '../features/palette/palette';
import { notesApi } from '../features/notes/store';
import { courseSlot, slotStyle } from '../features/themes/course-colors';
import { BUILT_IN_THEMES } from '../features/themes/presets';
import { loadAllTasks } from '../features/todo/actions';
import { openPage } from './components';

/** Palette commands for extension pages (same vocabulary as the LMS sidebar). */
export async function pageCommands(): Promise<Command[]> {
  const dark = document.documentElement.classList.contains('dark');
  const mode = dark ? 'dark' : 'light';
  const [snaps, tasks, custom, settings] = await Promise.all([snapshotsItem.getValue(), loadAllTasks(), listCustomThemes(), getSettings()]);
  const cmds: Command[] = [
    { id: 'dark', group: 'Actions', label: dark ? 'Switch to light mode' : 'Switch to dark mode', keywords: 'dark mode theme night', icon: dark ? 'sun' : 'moon', run: () => toggleDarkMode(dark) },
    { id: 'timer', group: 'Actions', label: 'Start or pause focus timer', keywords: 'pomodoro', icon: 'timer', run: () => void toggleTimer() },
    { id: 'reset', group: 'Actions', label: 'Reset focus timer', icon: 'rotate-ccw', run: () => resetTimer() },
    { id: 'agenda', group: 'Actions', label: 'Open agenda', icon: 'list-todo', run: () => openPage('planner', 'agenda') },
    { id: 'week', group: 'Actions', label: 'Open weekly planner', icon: 'calendar', run: () => openPage('planner', 'week') },
    { id: 'grades', group: 'Actions', label: 'Open grades and GPA', icon: 'calculator', run: () => openPage('planner', 'grades') },
    { id: 'notes', group: 'Actions', label: 'Open notes', icon: 'notebook-pen', run: () => openPage('planner', 'notes') },
    { id: 'focus', group: 'Actions', label: 'Open focus and music', icon: 'music', run: () => openPage('planner', 'focus') },
    { id: 'themes', group: 'Actions', label: 'Edit themes', icon: 'palette', run: () => openPage('options', 'themes') },
    { id: 'domains', group: 'Actions', label: 'Add a school website', icon: 'plus', run: () => openPage('options', 'domains') },
  ];
  for (const snap of Object.values(snaps)) {
    for (const c of snap.courses) {
      const st = settings.courseStyle[c.key];
      cmds.push({ id: `c-${c.key}`, group: 'Courses', label: st?.nickname || c.name, keywords: c.code, hint: c.scorePercent != null ? `${c.scorePercent.toFixed(1)}%` : undefined,
        dotStyle: slotStyle(courseSlot(c.key, st?.color), mode), run: () => void window.open(c.url, '_blank') });
    }
  }
  for (const t of tasks.filter((x) => !x.done).slice(0, 300)) {
    cmds.push({ id: `t-${t.id}`, group: 'Tasks', label: t.title, keywords: t.courseName, hint: t.courseName, icon: 'circle',
      run: () => (t.url ? void window.open(t.url, '_blank') : openPage('planner', 'agenda')) });
  }
  for (const n of (await notesApi.list()).slice(0, 300)) {
    cmds.push({ id: `n-${n.id}`, group: 'Notes', label: n.title || 'Untitled note', keywords: n.body.slice(0, 400), hint: n.courseName, icon: 'notebook-pen',
      run: () => openPage('planner', `notes/${n.id}`) });
  }
  for (const th of [...BUILT_IN_THEMES, ...custom]) {
    cmds.push({ id: `th-${th.id}`, group: 'Themes', label: `Theme: ${th.name}`, hint: th.mode === 'dark' ? 'Dark' : 'Light', icon: 'palette', run: () => useTheme(th.id, custom, dark) });
  }
  return cmds;
}
