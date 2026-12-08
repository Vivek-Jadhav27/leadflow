'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react';

export interface DateRange {
  from: string; // YYYY-MM-DD (local)
  to: string; // YYYY-MM-DD (local)
}

interface DateRangePickerProps {
  value: DateRange;
  onApply: (range: DateRange) => void;
  label?: string;
}

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const pad = (n: number) => String(n).padStart(2, '0');
const toKey = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
const parseKey = (k: string) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const fmt = (k: string) =>
  parseKey(k).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

/**
 * Calendar range picker. Nothing is applied until the user clicks "Apply".
 */
export function DateRangePicker({ value, onApply, label = 'Date added' }: DateRangePickerProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<DateRange>(value);
  const [viewDate, setViewDate] = useState(() => (value.from ? parseKey(value.from) : new Date()));
  const ref = useRef<HTMLDivElement>(null);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const openPicker = () => {
    setDraft(value);
    setViewDate(value.from ? parseKey(value.from) : new Date());
    setOpen(true);
  };

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();

  const cells = useMemo(() => {
    const first = new Date(year, month, 1).getDay();
    const days = new Date(year, month + 1, 0).getDate();
    return [
      ...Array.from({ length: first }, () => null),
      ...Array.from({ length: days }, (_, i) => toKey(year, month, i + 1)),
    ];
  }, [year, month]);

  const pickDay = (key: string) => {
    // First click (or restarting after a full range) sets the start; second click sets the end.
    if (!draft.from || (draft.from && draft.to)) {
      setDraft({ from: key, to: '' });
    } else if (key < draft.from) {
      setDraft({ from: key, to: draft.from });
    } else {
      setDraft({ from: draft.from, to: key });
    }
  };

  const apply = () => {
    if (!draft.from) return;
    onApply({ from: draft.from, to: draft.to || draft.from });
    setOpen(false);
  };

  const clear = () => {
    onApply({ from: '', to: '' });
    setDraft({ from: '', to: '' });
    setOpen(false);
  };

  const todayKey = (() => {
    const t = new Date();
    return toKey(t.getFullYear(), t.getMonth(), t.getDate());
  })();

  const hasValue = Boolean(value.from);
  const summary = hasValue
    ? value.from === value.to
      ? fmt(value.from)
      : `${fmt(value.from)} – ${fmt(value.to)}`
    : label;

  return (
    <div className="relative" ref={ref}>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => (open ? setOpen(false) : openPicker())}
          aria-label="Filter leads by date added range"
          className={`flex items-center gap-1.5 rounded-md border bg-white px-2.5 py-1.5 text-xs focus:outline-none ${
            hasValue ? 'border-[#ff7a59] text-[#2d3e50] font-semibold' : 'border-[#cbd8eb] text-[#33475b]'
          }`}
        >
          <CalendarIcon className="h-3.5 w-3.5 text-[#7c98b6]" />
          <span className="whitespace-nowrap">{summary}</span>
        </button>
        {hasValue && (
          <button
            type="button"
            onClick={clear}
            className="text-[#7c98b6] hover:text-[#33475b] p-0.5"
            aria-label="Clear date range"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {open && (
        <div className="absolute right-0 z-50 mt-1 w-64 rounded-lg border border-[#dfe3eb] bg-white p-3 shadow-xl">
          <div className="mb-2 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setViewDate(new Date(year, month - 1, 1))}
              className="rounded p-1 text-[#516f90] hover:bg-[#f5f8fa]"
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-xs font-bold text-[#2d3e50]">
              {MONTHS[month]} {year}
            </span>
            <button
              type="button"
              onClick={() => setViewDate(new Date(year, month + 1, 1))}
              className="rounded p-1 text-[#516f90] hover:bg-[#f5f8fa]"
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 text-center text-[10px] font-bold text-[#7c98b6] mb-1">
            {WEEKDAYS.map((w) => (
              <div key={w}>{w}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-y-0.5">
            {cells.map((key, i) => {
              if (!key) return <div key={`e${i}`} />;
              const isStart = key === draft.from;
              const isEnd = key === draft.to;
              const inRange = draft.from && draft.to && key > draft.from && key < draft.to;
              const edge = isStart || isEnd;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => pickDay(key)}
                  className={`h-7 text-xs transition-colors ${
                    edge
                      ? 'bg-[#ff7a59] text-white font-bold rounded-md'
                      : inRange
                        ? 'bg-[#fef0ec] text-[#2d3e50]'
                        : `text-[#33475b] hover:bg-[#f5f8fa] rounded-md ${key === todayKey ? 'font-bold text-[#ff7a59]' : ''}`
                  }`}
                >
                  {Number(key.slice(8))}
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-[#eaf0f6] pt-2">
            <span className="text-[10px] text-[#7c98b6] truncate">
              {draft.from ? (draft.to ? `${fmt(draft.from)} – ${fmt(draft.to)}` : `${fmt(draft.from)} – pick end`) : 'Pick a start date'}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded px-2 py-1 text-[11px] font-semibold text-[#516f90] hover:bg-[#f5f8fa]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={apply}
                disabled={!draft.from}
                className="rounded bg-[#ff7a59] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#e06646] disabled:opacity-40"
              >
                Apply
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
