import { icsDate, type CalendarEvent } from './ics';

/** "Add to Google Calendar" deep link. Opens a prefilled event; nothing is sent until the user saves. */
export function googleCalendarUrl(e: CalendarEvent): string {
  const p = new URLSearchParams({
    action: 'TEMPLATE',
    text: e.title,
    dates: `${icsDate(e.start)}/${icsDate(e.end)}`,
  });
  const details = [e.description, e.url].filter(Boolean).join('\n\n');
  if (details) p.set('details', details);
  return `https://calendar.google.com/calendar/render?${p.toString()}`;
}

/** Outlook on the web compose deep link (works for outlook.live.com personal accounts;
 * `office` switches to outlook.office.com for school/work accounts). */
export function outlookCalendarUrl(e: CalendarEvent, kind: 'live' | 'office' = 'live'): string {
  const host = kind === 'office' ? 'outlook.office.com' : 'outlook.live.com';
  const p = new URLSearchParams({
    path: '/calendar/action/compose',
    rru: 'addevent',
    subject: e.title,
    startdt: new Date(e.start).toISOString(),
    enddt: new Date(e.end).toISOString(),
  });
  const body = [e.description, e.url].filter(Boolean).join('\n\n');
  if (body) p.set('body', body);
  return `https://${host}/calendar/0/deeplink/compose?${p.toString()}`;
}
