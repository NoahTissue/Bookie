import { browser } from 'wxt/browser';
import { syncRegisteredScripts } from '../core/domains';
import { idbDelete, idbList, idbPut } from '../core/idb';
import { cleanDeck, cleanNote, validateMsg, type Msg } from '../core/messages';
import { LMS_SURFACES } from '../core/matches';
import { appIconPath, customDomainsItem, focusItem, getSettings, settingsItem, type FocusState } from '../core/storage';
import { advance, PHASE_LABEL, remainingMs } from '../features/focus/pomodoro';

const CONTENT_SCRIPT = 'content-scripts/lms.js';
const syncCustomDomains = () => syncRegisteredScripts(CONTENT_SCRIPT, 'canvas-calendar.css', LMS_SURFACES);
const END = 'focus-end';
const TICK = 'focus-tick';

export default defineBackground(() => {
  // Every listener is registered synchronously so the event that woke the worker is seen.
  browser.runtime.onInstalled.addListener(({ reason }) => {
    void init();
    // First install only: updates never interrupt with the welcome tour.
    if (reason === 'install') void browser.tabs.create({ url: browser.runtime.getURL('/welcome.html') });
  });
  browser.runtime.onStartup.addListener(() => void init());
  browser.permissions.onAdded.addListener(() => void syncCustomDomains());
  browser.permissions.onRemoved.addListener(() => void syncCustomDomains());
  customDomainsItem.watch(() => void syncCustomDomains());
  focusItem.watch((st) => void scheduleFocus(st));
  settingsItem.watch((s, old) => { if (s?.appIcon !== old?.appIcon) void applyAppIcon(); });

  browser.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === END) void onPhaseEnd();
    else if (alarm.name === TICK) void focusItem.getValue().then(updateBadge);
  });

  browser.runtime.onMessage.addListener((msg: unknown, sender, sendResponse) => {
    // Only our own extension's contexts; content scripts are validated by shape.
    if (sender.id !== browser.runtime.id || !validateMsg(msg)) return;
    handle(msg)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((e: Error) => sendResponse({ ok: false, error: e.message }));
    return true;
  });
});

async function init() {
  await syncCustomDomains().catch(() => undefined);
  await browser.action.setBadgeBackgroundColor({ color: '#2563EB' });
  await applyAppIcon();
  await scheduleFocus(await focusItem.getValue());
}

async function handle(msg: Msg): Promise<unknown> {
  switch (msg.type) {
    case 'notes:list':
      return idbList('notes', msg.courseKey);
    case 'notes:put':
      return idbPut('notes', cleanNote(msg.note));
    case 'notes:delete':
      return idbDelete('notes', msg.id);
    case 'decks:list':
      return idbList('decks', msg.courseKey);
    case 'decks:put':
      return idbPut('decks', cleanDeck(msg.deck));
    case 'open:page': {
      const url = browser.runtime.getURL(`/${msg.page}.html` as '/planner.html') + (msg.hash ? `#${msg.hash}` : '');
      await browser.tabs.create({ url });
      return null;
    }
  }
}

/** The toolbar icon the user picked. Chrome forgets setIcon on restart, so init() runs this again. */
async function applyAppIcon() {
  const { appIcon } = await getSettings();
  const path = (size: 16 | 32) => appIconPath(appIcon, size).slice(1);
  await browser.action.setIcon({ path: { 16: path(16), 32: path(32) } }).catch(() => undefined);
}

/** Alarms exist only while a timer runs: nothing wakes the worker otherwise. */
async function scheduleFocus(st: FocusState) {
  await browser.alarms.clear(END);
  await browser.alarms.clear(TICK);
  if (st.running && st.endsAt) {
    await browser.alarms.create(END, { when: st.endsAt });
    await browser.alarms.create(TICK, { periodInMinutes: 1 });
  }
  await updateBadge(st);
}

async function updateBadge(st: FocusState) {
  const s = await getSettings();
  if (!st.running) {
    await browser.action.setBadgeText({ text: st.remaining ? '❚❚' : '' });
    await browser.action.setTitle({ title: 'Bookie' });
    return;
  }
  const mins = Math.ceil(remainingMs(st, s.focus, Date.now()) / 60_000);
  await browser.action.setBadgeBackgroundColor({ color: st.phase === 'work' ? '#2563EB' : '#15803D' });
  await browser.action.setBadgeText({ text: `${mins}m` });
  await browser.action.setTitle({ title: `Bookie: ${PHASE_LABEL[st.phase]}, ${mins} min left` });
}

async function onPhaseEnd() {
  const [st, s] = await Promise.all([focusItem.getValue(), getSettings()]);
  if (!st.running || !st.endsAt || st.endsAt > Date.now() + 1000) return; // stale alarm
  const next = advance(st, s.focus, Date.now(), true);
  await focusItem.setValue(next); // triggers scheduleFocus via watch
  if (s.focus.notify && (await browser.permissions.contains({ permissions: ['notifications'] }))) {
    const done = st.phase === 'work';
    await browser.notifications.create(`bookie-${Date.now()}`, {
      type: 'basic',
      iconUrl: browser.runtime.getURL(appIconPath(s.appIcon, 128) as '/icon/128.png'),
      title: done ? 'Focus session done' : 'Break’s over',
      message: done
        ? `Take a ${next.phase === 'long' ? `${s.focus.long}-minute long` : `${s.focus.short}-minute`} break.`
        : next.running ? 'Next focus session started.' : 'Start your next focus session when you’re ready.',
      priority: 1,
    });
  }
}
