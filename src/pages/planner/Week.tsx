import { useState } from 'preact/hooks';
import { plannerItem, type Settings } from '../../core/storage';
import type { StudyBlock, Task } from '../../core/types';
import { addDays, courseLabel, dateKey, DAY_MS, hhmmToMinutes, parseDateKey, startOfDay, uid } from '../../core/util';
import { courseSlot, slotStyle } from '../../features/themes/course-colors';
import type { ThemeMode } from '../../features/themes/types';
import { googleCalendarUrl, outlookCalendarUrl } from '../../features/todo/calendar-links';
import { buildIcs, downloadIcs } from '../../features/todo/ics';
import { blocksForWeek, blockToEvent, dueEvent, minutesPlanned, nextFreeStart, weekDays } from '../../features/todo/planner';
import { CourseTag, Empty, Icon } from '../components';
import { useItem, useNow } from '../hooks';
import { PageHeader } from '../Layout';

const fmtMins = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ''}` : `${m}m`);

export function Week({ tasks, mode, courseStyle, sampleBlocks }: { tasks: Task[]; mode: ThemeMode; courseStyle?: Settings['courseStyle']; sampleBlocks?: StudyBlock[] }) {
  const paint = (key: string) => slotStyle(courseSlot(key, courseStyle?.[key]?.color), mode);
  const now = useNow(60_000);
  const savedBlocks = useItem(plannerItem);
  const [previewBlocks, setPreviewBlocks] = useState(sampleBlocks);
  const blocks = previewBlocks ?? savedBlocks ?? [];
  const [anchor, setAnchor] = useState(now);
  const [dragOver, setDragOver] = useState<string | null>(null);
  const [includeDue, setIncludeDue] = useState(true);
  const days = weekDays(anchor);
  const week = blocksForWeek(blocks, anchor);
  const todayKey = dateKey(now);
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const clock = new Date(now);
  const nowMin = clock.getHours() * 60 + clock.getMinutes();
  const nowLine = (
    <div key="now" class="now-line">
      <span class="tabular-nums">{clock.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</span>
    </div>
  );
  const weekEnd = parseDateKey(days[6]!).getTime() + DAY_MS;
  const open = tasks.filter((t) => !t.done && (t.dueAt === undefined || (t.dueAt >= startOfDay(now) - 7 * DAY_MS && t.dueAt < weekEnd + 7 * DAY_MS)));
  const total = minutesPlanned(Object.values(week).flat());

  const save = (next: StudyBlock[]) => previewBlocks ? setPreviewBlocks(next) : void plannerItem.setValue(next);
  const addBlock = (date: string, task?: Task) =>
    save([...blocks, {
      id: uid('b_'), date, start: nextFreeStart(week[date] ?? []), minutes: 60,
      title: task ? `Study: ${task.title}` : 'Study block', taskId: task?.id,
    }]);
  const update = (id: string, patch: Partial<StudyBlock>) => save(blocks.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  const remove = (id: string) => save(blocks.filter((b) => b.id !== id));

  const exportWeek = () => {
    const events = Object.values(week).flat().map((b) => blockToEvent(b, b.taskId ? byId.get(b.taskId) : undefined));
    if (includeDue) {
      for (const t of tasks) {
        if (t.done || t.dueAt === undefined || t.dueAt < parseDateKey(days[0]!).getTime() || t.dueAt >= weekEnd) continue;
        const e = dueEvent(t);
        if (e) events.push(e);
      }
    }
    downloadIcs(`bookie-week-${days[0]}`, buildIcs(events, Date.now(), 'Bookie study plan'));
  };

  return (
    <>
      <PageHeader
        title="Week planner"
        description="Drag a task onto a day to plan study time, then add it to your calendar. Nothing is sent anywhere until you choose a calendar."
        actions={
          <div class="flex flex-wrap items-center gap-2">
            <label class="flex items-center gap-2 text-xs text-bk-muted">
              <input type="checkbox" class="input" checked={includeDue} onChange={(e) => setIncludeDue((e.target as HTMLInputElement).checked)} />Include due dates
            </label>
            <button type="button" class="btn" disabled={!total && !includeDue} onClick={exportWeek}><Icon name="file-down" size={14} />Download .ics</button>
          </div>
        }
      />

      <div class="mb-4 flex items-center gap-2">
        <button type="button" class="btn" data-variant="outline" data-size="icon-sm" aria-label="Previous week" onClick={() => setAnchor(addDays(anchor, -7))}><Icon name="chevron-left" /></button>
        <button type="button" class="btn" data-variant="outline" data-size="sm" onClick={() => setAnchor(now)}>This week</button>
        <button type="button" class="btn" data-variant="outline" data-size="icon-sm" aria-label="Next week" onClick={() => setAnchor(addDays(anchor, 7))}><Icon name="chevron-right" /></button>
        <h2 class="ml-2 text-base tabular-nums">
          {parseDateKey(days[0]!).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – {parseDateKey(days[6]!).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
        </h2>
        <span class="ml-auto text-bk-muted tabular-nums">{fmtMins(total)} planned</span>
      </div>

      <div class="grid gap-4 lg:grid-cols-[240px_1fr]">
        <section aria-label="Tasks to plan">
          <h3 class="mb-2 text-xs font-semibold text-bk-muted">Tasks to plan</h3>
          {open.length ? (
            <ul class="flex max-h-[70vh] flex-col gap-1.5 overflow-auto">
              {open.slice(0, 60).map((t) => (
                <li key={t.id} draggable class="card shrink-0 cursor-grab gap-1 px-3 py-2.5 transition-colors hover:border-bk-muted active:cursor-grabbing"
                  onDragStart={(e) => { e.dataTransfer!.setData('text/bookie-task', t.id); e.dataTransfer!.effectAllowed = 'copy'; }}>
                  <span class="line-clamp-2 font-medium">{t.title}</span>
                  <span class="flex items-center gap-2 text-xs text-bk-muted">
                    {t.courseKey && t.courseName ? <CourseTag style={paint(t.courseKey)} label={courseStyle?.[t.courseKey]?.nickname || courseLabel(t.courseName)} title={t.courseName} /> : null}
                    {t.dueAt ? <span class="whitespace-nowrap tabular-nums">{new Date(t.dueAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span> : 'No date'}
                    {/* Keyboard alternative to drag and drop */}
                    <select class="select ml-auto h-8 w-[84px] shrink-0 py-0 text-xs" aria-label={`Plan “${t.title}” on`} value=""
                      onChange={(e) => { const v = (e.target as HTMLSelectElement).value; if (v) void addBlock(v, t); }}>
                      <option value="">Plan on…</option>
                      {days.map((d) => <option key={d} value={d}>{parseDateKey(d).toLocaleDateString(undefined, { weekday: 'long' })}</option>)}
                    </select>
                  </span>
                </li>
              ))}
            </ul>
          ) : <Empty icon="calendar">No open tasks. Add some in Agenda.</Empty>}
        </section>

        <div class="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-7">
          {days.map((d) => {
            const isToday = d === todayKey;
            const list = week[d] ?? [];
            const items = list.map((b) => <Block key={b.id} block={b} task={b.taskId ? byId.get(b.taskId) : undefined} paint={paint} onChange={(p) => void update(b.id, p)} onRemove={() => void remove(b.id)} />);
            // "Now" sits above the first block that hasn't started yet.
            if (isToday) {
              const at = list.findIndex((b) => hhmmToMinutes(b.start) > nowMin);
              items.splice(at < 0 ? items.length : at, 0, nowLine);
            }
            return (
              <section
                key={d} aria-label={parseDateKey(d).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
                class={`flex min-h-[220px] flex-col gap-1.5 rounded-card border bg-bk-surface p-2 transition-colors ${dragOver === d ? 'border-bk-accent bg-bk-accent-soft' : 'border-bk-border'}`}
                onDragOver={(e) => { e.preventDefault(); setDragOver(d); }}
                onDragLeave={() => setDragOver(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(null);
                  const id = e.dataTransfer?.getData('text/bookie-task');
                  const blockId = e.dataTransfer?.getData('text/bookie-block');
                  if (id) void addBlock(d, byId.get(id));
                  else if (blockId) void update(blockId, { date: d });
                }}
              >
                <header class="flex items-baseline justify-between px-1">
                  <span class={`flex items-center gap-1 text-xs font-semibold ${isToday ? 'text-bk-text' : 'text-bk-muted'}`}>
                    {parseDateKey(d).toLocaleDateString(undefined, { weekday: 'short' })} <span class={`tabular-nums ${isToday ? 'today-date' : ''}`}>{parseDateKey(d).getDate()}</span>
                  </span>
                  <span class="text-xs text-bk-muted tabular-nums">{list.length ? fmtMins(minutesPlanned(list)) : ''}</span>
                </header>
                {items}
                <button type="button" class="btn mt-auto" data-variant="ghost" data-size="xs" onClick={() => void addBlock(d)}><Icon name="plus" size={12} />Block</button>
              </section>
            );
          })}
        </div>
      </div>
    </>
  );
}

function Block({ block, task, paint, onChange, onRemove }: { block: StudyBlock; task?: Task; paint: (courseKey: string) => string; onChange: (p: Partial<StudyBlock>) => void; onRemove: () => void }) {
  const [edit, setEdit] = useState(false);
  const ev = blockToEvent(block, task);
  return (
    <article draggable class="time-block" style={task?.courseKey ? paint(task.courseKey) : undefined}
      onDragStart={(e) => e.dataTransfer!.setData('text/bookie-block', block.id)}>
      <div class="flex items-center gap-1">
        <span class="font-semibold tabular-nums">{block.start}</span>
        <button type="button" class="btn ml-auto" data-variant="ghost" data-size="icon-xs" aria-label={edit ? 'Done editing' : `Edit ${block.title}`} onClick={() => setEdit(!edit)}>
          <Icon name={edit ? 'check' : 'pencil'} size={12} />
        </button>
      </div>
      {edit ? (
        <div class="mt-1 flex flex-col gap-1">
          <input class="input h-8 text-xs" aria-label="Block title" value={block.title} onChange={(e) => onChange({ title: (e.target as HTMLInputElement).value.slice(0, 200) })} />
          <div class="flex gap-1">
            <input class="input h-8 text-xs tabular-nums" type="time" aria-label="Start time" value={block.start} onChange={(e) => onChange({ start: (e.target as HTMLInputElement).value || block.start })} />
            <select class="select h-8 text-xs" aria-label="Length" value={String(block.minutes)} onChange={(e) => onChange({ minutes: Number((e.target as HTMLSelectElement).value) })}>
              {[15, 25, 30, 45, 60, 90, 120, 180].map((m) => <option key={m} value={m}>{fmtMins(m)}</option>)}
            </select>
          </div>
          <div class="flex flex-wrap gap-1">
            <a class="btn" data-variant="outline" data-size="xs" href={googleCalendarUrl(ev)} target="_blank" rel="noopener noreferrer">Google</a>
            <a class="btn" data-variant="outline" data-size="xs" href={outlookCalendarUrl(ev)} target="_blank" rel="noopener noreferrer">Outlook</a>
            <a class="btn" data-variant="outline" data-size="xs" href={outlookCalendarUrl(ev, 'office')} target="_blank" rel="noopener noreferrer" title="Outlook for school or work accounts">Outlook 365</a>
            <button type="button" class="btn ml-auto" data-variant="ghost" data-size="icon-xs" aria-label="Delete block" onClick={onRemove}><Icon name="trash-2" size={12} /></button>
          </div>
        </div>
      ) : (
        <>
          <p class="line-clamp-3 break-words">{block.title}</p>
          <span class="tabular-nums">{fmtMins(block.minutes)}</span>
        </>
      )}
    </article>
  );
}
