import {
  completionLogItem,
  lmsTaskStateItem,
  personalTasksItem,
  snapshotsItem,
} from '../../core/storage';
import type { Subtask, Task } from '../../core/types';
import { uid } from '../../core/util';
import { mergeTasks } from './aggregate';
import { logCompletion } from './streak';

/** Every task Bookie knows about, merged and sorted. */
export async function loadAllTasks(): Promise<Task[]> {
  const [snaps, personal, state] = await Promise.all([
    snapshotsItem.getValue(),
    personalTasksItem.getValue(),
    lmsTaskStateItem.getValue(),
  ]);
  return mergeTasks(Object.values(snaps), personal, state);
}

export async function setDone(task: Task, done: boolean, now = Date.now()): Promise<void> {
  if (task.done === done) return;
  if (task.source === 'personal') {
    const list = await personalTasksItem.getValue();
    await personalTasksItem.setValue(list.map((t) => (t.id === task.id ? { ...t, done, doneAt: done ? now : undefined } : t)));
  } else {
    const state = await lmsTaskStateItem.getValue();
    await lmsTaskStateItem.setValue({ ...state, [task.id]: { ...state[task.id], done, doneAt: done ? now : undefined } });
  }
  await completionLogItem.setValue(logCompletion(await completionLogItem.getValue(), now, done ? 1 : -1));
}

export async function addPersonalTask(input: { title: string; dueAt?: number; courseKey?: string; courseName?: string }): Promise<Task> {
  const t: Task = {
    id: uid('p_'),
    source: 'personal',
    title: input.title.trim().slice(0, 300),
    dueAt: input.dueAt,
    courseKey: input.courseKey,
    courseName: input.courseName,
    done: false,
    subtasks: [],
  };
  await personalTasksItem.setValue([...(await personalTasksItem.getValue()), t]);
  return t;
}

export async function updatePersonalTask(id: string, patch: Partial<Task>): Promise<void> {
  const list = await personalTasksItem.getValue();
  await personalTasksItem.setValue(list.map((t) => (t.id === id ? { ...t, ...patch, id: t.id, source: 'personal' } : t)));
}

export async function deletePersonalTask(id: string): Promise<void> {
  await personalTasksItem.setValue((await personalTasksItem.getValue()).filter((t) => t.id !== id));
}

export async function setSubtasks(task: Task, subtasks: Subtask[]): Promise<void> {
  if (task.source === 'personal') return updatePersonalTask(task.id, { subtasks });
  const state = await lmsTaskStateItem.getValue();
  await lmsTaskStateItem.setValue({ ...state, [task.id]: { done: task.done, ...state[task.id], subtasks } });
}

export function addSubtask(task: Task, title: string): Promise<void> {
  return setSubtasks(task, [...task.subtasks, { id: uid('s_'), title: title.trim().slice(0, 200), done: false }]);
}

export function toggleSubtask(task: Task, id: string): Promise<void> {
  return setSubtasks(task, task.subtasks.map((s) => (s.id === id ? { ...s, done: !s.done } : s)));
}

export function removeSubtask(task: Task, id: string): Promise<void> {
  return setSubtasks(task, task.subtasks.filter((s) => s.id !== id));
}

/** "tomorrow", "fri", "dec 3", "12/3" → epoch ms at 23:59 local; undefined if no date. */
export function parseQuickDue(s: string, now: number): { title: string; dueAt?: number } {
  const days = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  const weekday = 'sun(?:day)?|mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:r(?:s(?:day)?)?)?|fri(?:day)?|sat(?:urday)?';
  const re = new RegExp(`\\s+(?:due\\s+)?(today|tonight|tomorrow|tmrw|(?:next\\s+)?(?:${weekday})|\\d{1,2}\\/\\d{1,2})$`, 'i');
  const m = re.exec(s);
  if (!m) return { title: s.trim() };
  const word = m[1]!.toLowerCase();
  const d = new Date(now);
  d.setHours(23, 59, 0, 0);
  if (word === 'tomorrow' || word === 'tmrw') d.setDate(d.getDate() + 1);
  else if (/^\d/.test(word)) {
    const [mo, da] = word.split('/').map(Number);
    d.setMonth(mo! - 1, da!);
    if (d.getTime() < now - 86_400_000) d.setFullYear(d.getFullYear() + 1);
  } else if (word !== 'today' && word !== 'tonight') {
    const target = days.indexOf(word.replace(/^next\s+/, '').slice(0, 3));
    let diff = (target - d.getDay() + 7) % 7 || 7;
    if (word.startsWith('next')) diff += diff < 7 ? 7 : 0;
    d.setDate(d.getDate() + diff);
  }
  return { title: s.slice(0, m.index).trim(), dueAt: d.getTime() };
}
