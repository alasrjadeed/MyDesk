import { useMemo, useState, type FormEvent } from 'react';
import {
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  MoonStar,
  Plus,
  Settings2,
  Trash2,
} from 'lucide-react';
import { todayISO } from '../../data/presets';
import type { CalendarEvent } from '../../types';
import {
  getHijriParts,
  getIslamicOccasionInfo,
  type IslamicOccasionInfo,
} from '../../utils/hijri';

interface ICalAppProps {
  events: CalendarEvent[];
  isJafari?: boolean;
  onAddEvent: (date: string, time: string, title: string) => void;
  onDeleteEvent: (id: string) => void;
  onOpenSettings?: () => void;
}

interface UpcomingItem {
  id: string;
  iso: string;
  dateObj: Date;
  hijriLabel: string;
  title: string;
  subtitle: string;
  daysAway: number;
  kind: 'holiday' | 'jafari' | 'observance' | 'personal';
  time?: string;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function toISODate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function parseISOLocal(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

function formatDaysAway(days: number): string {
  if (days <= 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  return `In ${days} days`;
}

export function ICalApp({
  events,
  isJafari = false,
  onAddEvent,
  onDeleteEvent,
  onOpenSettings,
}: ICalAppProps) {
  const today = todayISO();
  const [viewMonth, setViewMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selectedISO, setSelectedISO] = useState(today);
  const [newTime, setNewTime] = useState('12:00');
  const [newTitle, setNewTitle] = useState('');

  const monthLabel = viewMonth.toLocaleDateString('en-GB', {
    month: 'long',
    year: 'numeric',
  });

  const gridDays = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const prevMonthDays = new Date(year, month, 0).getDate();

    const cells: {
      iso: string;
      day: number;
      inMonth: boolean;
      hijriDay: number;
      hijriMonthName: string;
      occasion: IslamicOccasionInfo | null;
    }[] = [];

    const pushDay = (d: Date, inMonth: boolean) => {
      const h = getHijriParts(d);
      cells.push({
        iso: toISODate(d),
        day: d.getDate(),
        inMonth,
        hijriDay: h.day,
        hijriMonthName: h.monthName,
        occasion: getIslamicOccasionInfo(h.month, h.day, isJafari),
      });
    };

    for (let i = firstWeekday - 1; i >= 0; i--) {
      pushDay(new Date(year, month - 1, prevMonthDays - i, 12), false);
    }
    for (let i = 1; i <= daysInMonth; i++) {
      pushDay(new Date(year, month, i, 12), true);
    }
    while (cells.length < 42) {
      const offset = cells.length - (firstWeekday + daysInMonth) + 1;
      pushDay(new Date(year, month + 1, offset, 12), false);
    }
    return cells;
  }, [viewMonth, isJafari]);

  const upcomingItems = useMemo(() => {
    const baseToday = parseISOLocal(today);
    const items: UpcomingItem[] = [];

    // 1. Personal scheduled events from today onwards
    for (const ev of events) {
      if (ev.date < today) continue;
      const dt = parseISOLocal(ev.date);
      const diffDays = Math.round((dt.getTime() - baseToday.getTime()) / 86400000);
      const h = getHijriParts(dt);
      items.push({
        id: `p-${ev.id}`,
        iso: ev.date,
        dateObj: dt,
        hijriLabel: `${h.day} ${h.monthName}`,
        title: ev.title,
        subtitle: `Personal · ${ev.time}`,
        daysAway: diffDays,
        kind: 'personal',
        time: ev.time,
      });
    }

    // 2. Muslim holidays & Shia (Jafari) events for the next 120 days
    for (let offset = 0; offset <= 120; offset++) {
      const dt = new Date(baseToday);
      dt.setDate(dt.getDate() + offset);
      const h = getHijriParts(dt);
      const info = getIslamicOccasionInfo(h.month, h.day, isJafari);
      if (!info) continue;
      items.push({
        id: `h-${toISODate(dt)}-${info.key}`,
        iso: toISODate(dt),
        dateObj: dt,
        hijriLabel: `${h.day} ${h.monthName}`,
        title: info.title,
        subtitle: info.isHoliday
          ? 'Muslim Holiday'
          : info.isJafariEvent
            ? 'Shia (Jafari) Event'
            : 'Islamic Observance',
        daysAway: offset,
        kind: info.isHoliday ? 'holiday' : info.isJafariEvent ? 'jafari' : 'observance',
      });
    }

    items.sort((a, b) => {
      if (a.iso !== b.iso) return a.iso.localeCompare(b.iso);
      const rank = (k: UpcomingItem['kind']) =>
        k === 'holiday' ? 0 : k === 'jafari' ? 1 : k === 'observance' ? 2 : 3;
      const rDiff = rank(a.kind) - rank(b.kind);
      if (rDiff !== 0) return rDiff;
      return (a.time ?? '').localeCompare(b.time ?? '');
    });

    return items;
  }, [events, today, isJafari]);

  const nextUpcoming = upcomingItems[0] ?? null;
  const comingAfter = upcomingItems.slice(1, 5);

  const eventCountByDate = useMemo(() => {
    const map = new Map<string, number>();
    for (const ev of events) {
      map.set(ev.date, (map.get(ev.date) ?? 0) + 1);
    }
    return map;
  }, [events]);

  const selectedAgenda = useMemo(
    () =>
      events
        .filter((e) => e.date === selectedISO)
        .sort((a, b) => a.time.localeCompare(b.time)),
    [events, selectedISO]
  );

  const selectedDateObj = useMemo(() => parseISOLocal(selectedISO), [selectedISO]);
  const selectedHijri = useMemo(() => getHijriParts(selectedDateObj), [selectedDateObj]);
  const selectedOccasion = useMemo(
    () => getIslamicOccasionInfo(selectedHijri.month, selectedHijri.day, isJafari),
    [selectedHijri.month, selectedHijri.day, isJafari]
  );

  const selectedDateLabel = useMemo(
    () =>
      selectedDateObj.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
      }),
    [selectedDateObj]
  );

  const jumpToDate = (item: UpcomingItem) => {
    setSelectedISO(item.iso);
    setViewMonth(new Date(item.dateObj.getFullYear(), item.dateObj.getMonth(), 1));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title) return;
    onAddEvent(selectedISO, newTime || '12:00', title);
    setNewTitle('');
  };

  const kindMark = (kind: UpcomingItem['kind']) =>
    kind === 'holiday' ? '★' : kind === 'personal' ? '•' : '✦';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 divide-y-2 lg:divide-y-0 lg:divide-x-2 divide-[var(--ink-border)]">
      {/* Left Column: Month Grid + Featured Upcoming & Coming Next */}
      <div className="lg:col-span-7 p-5 sm:p-6 flex flex-col gap-5">
        <div>
          <div className="flex items-center justify-between gap-2 mb-3">
            <button
              type="button"
              onClick={() =>
                setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() - 1, 1))
              }
              data-tv-focusable="true"
              className="ink-btn inline-flex h-10 w-10 items-center justify-center"
              aria-label="Previous month"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <div className="text-center">
              <h2 className="font-display text-lg sm:text-xl font-bold">{monthLabel}</h2>
              <p className="text-[11px] text-[var(--ink-muted)]">
                {isJafari
                  ? 'Muslim Holidays & Shia (Jafari) Events'
                  : 'Muslim Holidays & Personal Agenda'}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 1))
              }
              data-tv-focusable="true"
              className="ink-btn inline-flex h-10 w-10 items-center justify-center"
              aria-label="Next month"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>

          <div className="grid grid-cols-7 text-center text-xs font-bold mb-2">
            {WEEKDAYS.map((day) => (
              <div key={day} className="py-1.5 text-[var(--ink-muted)]">
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {gridDays.map((cell) => {
              const isSelected = cell.iso === selectedISO;
              const isToday = cell.iso === today;
              const count = eventCountByDate.get(cell.iso) ?? 0;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  title={cell.occasion?.title}
                  onClick={() => setSelectedISO(cell.iso)}
                  data-tv-focusable="true"
                  className={`relative flex min-h-[46px] flex-col items-center justify-center rounded-lg font-mono tabular-nums text-sm transition-colors ${
                    isSelected
                      ? 'bg-[var(--ink-invert-bg)] text-[var(--ink-invert-text)] font-bold'
                      : isToday
                        ? 'border-2 border-[var(--ink-border)] font-bold'
                        : cell.inMonth
                          ? cell.occasion?.isHoliday
                            ? 'border border-[var(--ink-border)] bg-[var(--ink-surface)] font-semibold'
                            : 'hover:bg-[var(--ink-surface)] font-medium'
                          : 'text-[var(--ink-muted)] opacity-45 hover:opacity-80'
                  }`}
                >
                  <span className="leading-none">{cell.day}</span>
                  <span
                    className={`mt-1 text-[9px] leading-none font-bold ${
                      isSelected ? 'text-[var(--ink-invert-text)]' : 'text-[var(--ink-muted)]'
                    }`}
                  >
                    {cell.occasion ? (cell.occasion.isHoliday ? '★' : '✦') : ''}
                    {cell.occasion && count > 0 ? ' ' : ''}
                    {count > 0 ? '•'.repeat(Math.min(3, count)) : ''}
                    {!cell.occasion && count === 0 ? `${cell.hijriDay}` : ''}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)]">
            <span>★ Holiday · ✦ Islamic / Jafari · • Event</span>
            {onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                className="inline-flex items-center gap-1 underline underline-offset-2 hover:text-[var(--ink-text)]"
              >
                <Settings2 className="h-3 w-3" />
                <span>{isJafari ? 'Shia (Jafari) active' : 'Switch to Shia (Jafari)'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Most Upcoming Event + Rest Coming After (fills bottom space cleanly) */}
        {nextUpcoming && (
          <section className="border-t-2 border-[var(--ink-border)] pt-4 space-y-3 mt-auto">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CalendarClock className="h-4 w-4 shrink-0" />
                <h3 className="font-display text-sm font-bold tracking-tight">
                  Up Next
                </h3>
              </div>
              <span className="font-mono text-[11px] font-bold text-[var(--ink-muted)] tabular-nums">
                {formatDaysAway(nextUpcoming.daysAway)}
              </span>
            </div>

            <button
              type="button"
              onClick={() => jumpToDate(nextUpcoming)}
              data-tv-focusable="true"
              className="w-full text-left rounded-xl border-2 border-[var(--ink-border)] bg-[var(--ink-invert-bg)] text-[var(--ink-invert-text)] p-3.5 sm:p-4 flex items-center justify-between gap-4 transition-opacity hover:opacity-95"
            >
              <div className="min-w-0 space-y-0.5">
                <p className="text-[11px] opacity-80 font-medium">
                  {kindMark(nextUpcoming.kind)} {nextUpcoming.subtitle}
                </p>
                <p className="font-display text-base font-bold leading-snug line-clamp-2">
                  {nextUpcoming.title}
                </p>
              </div>
              <div className="shrink-0 text-right font-mono tabular-nums border-l border-current/25 pl-3.5">
                <p className="text-lg font-bold leading-none">
                  {nextUpcoming.dateObj.toLocaleDateString('en-GB', {
                    day: 'numeric',
                    month: 'short',
                  })}
                </p>
                <p className="text-[10px] opacity-80 mt-1 whitespace-nowrap">
                  {nextUpcoming.hijriLabel}
                </p>
              </div>
            </button>

            {comingAfter.length > 0 && (
              <div className="space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)] px-1">
                  Coming Next
                </p>
                <ul className="divide-y divide-[var(--ink-hairline)] rounded-xl border border-[var(--ink-border)] bg-[var(--ink-paper)] overflow-hidden">
                  {comingAfter.map((item) => {
                    const active = item.iso === selectedISO;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => jumpToDate(item)}
                          className={`w-full text-left px-3 py-2 flex items-center justify-between gap-3 text-xs transition-colors ${
                            active
                              ? 'bg-[var(--ink-surface)] font-bold'
                              : 'hover:bg-[var(--ink-surface)]/70'
                          }`}
                        >
                          <div className="min-w-0 flex items-baseline gap-2">
                            <span className="font-mono font-bold tabular-nums shrink-0 w-[54px]">
                              {item.dateObj.toLocaleDateString('en-GB', {
                                day: 'numeric',
                                month: 'short',
                              })}
                            </span>
                            <span className="truncate">
                              {kindMark(item.kind)} {item.title}
                            </span>
                          </div>
                          <span className="font-mono text-[10px] text-[var(--ink-muted)] tabular-nums shrink-0 whitespace-nowrap">
                            {formatDaysAway(item.daysAway)}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </section>
        )}
      </div>

      {/* Right Column: Selected Day Agenda & Add Form */}
      <div className="lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between gap-5">
        <div className="space-y-4">
          <div className="border-b border-[var(--ink-hairline)] pb-2.5 flex items-start justify-between gap-2">
            <div>
              <h3 className="font-display text-base sm:text-lg font-bold">
                Agenda — {selectedDateLabel}
              </h3>
              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[var(--ink-muted)]">
                <MoonStar className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {selectedHijri.day} {selectedHijri.monthName} {selectedHijri.year} هـ
                </span>
              </p>
            </div>
            {selectedISO !== today && (
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  setSelectedISO(today);
                  setViewMonth(new Date(now.getFullYear(), now.getMonth(), 1));
                }}
                className="ink-btn px-2.5 min-h-[30px] text-[11px] font-medium shrink-0"
              >
                Today
              </button>
            )}
          </div>

          {selectedOccasion && (
            <div className="ink-panel p-3.5 space-y-0.5">
              <p className="text-[10px] font-bold uppercase tracking-wide text-[var(--ink-muted)]">
                {selectedOccasion.isHoliday
                  ? '★ Muslim Holiday'
                  : selectedOccasion.isJafariEvent
                    ? '✦ Shia (Jafari) Event'
                    : '✦ Islamic Observance'}
              </p>
              <p className="text-sm font-medium leading-snug">{selectedOccasion.title}</p>
            </div>
          )}

          <ul className="divide-y divide-[var(--ink-hairline)]">
            {selectedAgenda.length === 0 ? (
              <li className="py-6 text-sm text-[var(--ink-muted)]">
                No personal events scheduled for this day.
              </li>
            ) : (
              selectedAgenda.map((ev) => (
                <li key={ev.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0 flex items-baseline gap-2.5">
                    <span className="font-mono tabular-nums text-sm font-bold shrink-0">
                      {ev.time}
                    </span>
                    <span className="text-sm truncate">{ev.title}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteEvent(ev.id)}
                    aria-label={`Delete ${ev.title}`}
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg hover:bg-[var(--ink-surface)]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>

        <form onSubmit={handleSubmit} className="space-y-2.5 border-t border-[var(--ink-hairline)] pt-4">
          <div className="flex gap-2">
            <input
              type="time"
              value={newTime}
              onChange={(e) => setNewTime(e.target.value)}
              aria-label="Event time"
              className="ink-input min-h-[42px] px-2.5 font-mono text-xs shrink-0"
            />
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Add agenda item…"
              aria-label="Event title"
              className="ink-input min-h-[42px] flex-1 min-w-0 px-3 text-sm"
            />
          </div>
          <button
            type="submit"
            className="ink-btn-primary inline-flex min-h-[42px] w-full items-center justify-center gap-2 text-sm font-medium"
          >
            <Plus className="h-4 w-4" />
            <span>Add Event</span>
          </button>
        </form>
      </div>
    </div>
  );
}
