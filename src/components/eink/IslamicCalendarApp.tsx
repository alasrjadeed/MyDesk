import { useMemo, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, MoonStar, Settings2 } from 'lucide-react';
import {
  buildHijriMonth,
  getHijriParts,
  getIslamicOccasionInfo,
} from '../../utils/hijri';

interface IslamicCalendarAppProps {
  isJafari?: boolean;
  onOpenSettings?: () => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function IslamicCalendarApp({
  isJafari = false,
  onOpenSettings,
}: IslamicCalendarAppProps) {
  const [anchor, setAnchor] = useState(() => new Date());
  const [selectedDate, setSelectedDate] = useState(() => new Date());

  const monthData = useMemo(() => buildHijriMonth(anchor), [anchor]);
  const leadingBlanks = monthData.cells[0]?.gregorian.getDay() ?? 0;
  const selectedHijri = useMemo(() => getHijriParts(selectedDate), [selectedDate]);
  const occasion = getIslamicOccasionInfo(
    selectedHijri.month,
    selectedHijri.day,
    isJafari
  );

  const monthEvents = useMemo(() => {
    return monthData.cells
      .map((cell) => {
        const info = getIslamicOccasionInfo(
          cell.hijri.month,
          cell.hijri.day,
          isJafari
        );
        return info ? { cell, info } : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [monthData.cells, isJafari]);

  const isSameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 divide-y-2 lg:divide-y-0 lg:divide-x-2 divide-[var(--ink-border)]">
      <div className="lg:col-span-8 p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3 mb-3">
          <button
            type="button"
            onClick={() => setAnchor(monthData.prevMonthAnchor)}
            data-tv-focusable="true"
            className="ink-btn inline-flex h-10 w-10 items-center justify-center"
            aria-label="Previous Hijri month"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <div className="text-center">
            <h2 className="font-display text-lg sm:text-xl font-bold">{monthData.title}</h2>
            <p className="text-[11px] text-[var(--ink-muted)]">
              {isJafari
                ? 'Muslim Holidays & Shia (Jafari) Events'
                : 'Muslim Holidays & Observances'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAnchor(monthData.nextMonthAnchor)}
            data-tv-focusable="true"
            className="ink-btn inline-flex h-10 w-10 items-center justify-center"
            aria-label="Next Hijri month"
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

        <div className="grid grid-cols-7 gap-1.5">
          {Array.from({ length: leadingBlanks }).map((_, i) => (
            <div key={`blank-${i}`} />
          ))}
          {monthData.cells.map((cell) => {
            const selected = isSameDay(cell.gregorian, selectedDate);
            const info = getIslamicOccasionInfo(
              cell.hijri.month,
              cell.hijri.day,
              isJafari
            );
            return (
              <button
                key={cell.hijri.day}
                type="button"
                onClick={() => setSelectedDate(cell.gregorian)}
                title={info?.title}
                data-tv-focusable="true"
                className={`flex min-h-[50px] flex-col items-center justify-center rounded-lg font-mono tabular-nums transition-colors ${
                  selected
                    ? 'bg-[var(--ink-invert-bg)] text-[var(--ink-invert-text)] font-bold'
                    : cell.isToday
                      ? 'border-2 border-[var(--ink-border)] font-bold'
                      : info?.isHoliday
                        ? 'border border-[var(--ink-border)] bg-[var(--ink-surface)] font-semibold'
                        : 'hover:bg-[var(--ink-surface)] font-medium'
                }`}
              >
                <span className="text-sm leading-none">{cell.hijri.day}</span>
                <span
                  className={`mt-1 text-[10px] leading-none ${
                    selected ? 'opacity-85' : 'text-[var(--ink-muted)]'
                  }`}
                >
                  {cell.gregorian.getDate()}
                  {info ? (info.isHoliday ? ' ★' : ' •') : ''}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)]">
          <span>★ Holiday · • Observance / Event</span>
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

      <div className="lg:col-span-4 p-5 sm:p-6 space-y-5">
        <div className="space-y-2.5">
          <h3 className="font-display text-base font-bold border-b border-[var(--ink-hairline)] pb-2">
            Selected Day
          </h3>
          <div className="flex items-center gap-2.5 text-sm">
            <MoonStar className="h-4 w-4 shrink-0" />
            <span className="font-medium">
              {selectedHijri.day} {selectedHijri.monthName} {selectedHijri.year} هـ
            </span>
          </div>
          <div className="flex items-center gap-2.5 text-sm">
            <Calendar className="h-4 w-4 shrink-0" />
            <span className="tabular-nums">
              {selectedDate.toLocaleDateString('en-GB', {
                weekday: 'short',
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
            </span>
          </div>
          {occasion ? (
            <div className="ink-panel p-3 mt-2 space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--ink-muted)]">
                {occasion.isHoliday
                  ? 'Muslim Holiday'
                  : occasion.isJafariEvent
                    ? 'Shia (Jafari) Event'
                    : 'Islamic Observance'}
              </p>
              <p className="text-sm font-medium leading-snug">{occasion.title}</p>
            </div>
          ) : (
            <p className="text-xs text-[var(--ink-muted)] pt-1">
              No major Islamic occasion on this date.
            </p>
          )}
        </div>

        <div className="space-y-2 border-t border-[var(--ink-hairline)] pt-4">
          <h3 className="font-display text-sm font-bold">
            Events in {monthData.title}
          </h3>
          {monthEvents.length === 0 ? (
            <p className="text-xs text-[var(--ink-muted)]">
              No holidays listed for this Hijri month.
            </p>
          ) : (
            <ul className="max-h-56 overflow-y-auto divide-y divide-[var(--ink-hairline)] pr-1">
              {monthEvents.map(({ cell, info }) => {
                const active = isSameDay(cell.gregorian, selectedDate);
                return (
                  <li key={info.key}>
                    <button
                      type="button"
                      onClick={() => setSelectedDate(cell.gregorian)}
                      className={`w-full text-left py-2 px-2 rounded-lg transition-colors ${
                        active
                          ? 'bg-[var(--ink-invert-bg)] text-[var(--ink-invert-text)]'
                          : 'hover:bg-[var(--ink-surface)]'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2 text-xs font-mono tabular-nums">
                        <span className="font-bold">
                          {info.isHoliday ? '★ ' : '• '}
                          {cell.hijri.day} {cell.hijri.monthName}
                        </span>
                        <span className={active ? 'opacity-80' : 'text-[var(--ink-muted)]'}>
                          {cell.gregorian.toLocaleDateString('en-GB', {
                            day: 'numeric',
                            month: 'short',
                          })}
                        </span>
                      </div>
                      <p className="text-xs leading-snug mt-0.5">{info.title}</p>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            const now = new Date();
            setAnchor(now);
            setSelectedDate(now);
          }}
          className="ink-btn min-h-[42px] w-full text-sm font-medium"
        >
          Jump to Today
        </button>
      </div>
    </div>
  );
}
