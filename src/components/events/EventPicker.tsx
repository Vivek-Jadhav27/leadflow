'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, Check, ChevronDown, Plus, Search, X } from 'lucide-react';
import type { CrmEvent } from '@/types/crm';

interface EventPickerProps {
  events: CrmEvent[];
  /** In 'filter' mode, 'all' = All Events, 'none' = No Event, or an eventId. In 'select' mode, '' = No Event, or an eventId. */
  value: string;
  onChange: (value: string) => void;
  mode?: 'filter' | 'select';
  /** Optional lead count per eventId to display alongside each event. */
  countsByEventId?: Map<string, number>;
  /** Optional callback to open an inline/modal "Create Event" flow. */
  onCreateNew?: () => void;
  placeholder?: string;
  className?: string;
  buttonClassName?: string;
  align?: 'left' | 'right';
}

/**
 * Searchable Event dropdown designed to scale smoothly when a workspace runs many events.
 */
export function EventPicker({
  events,
  value,
  onChange,
  mode = 'filter',
  countsByEventId,
  onCreateNew,
  placeholder,
  className = '',
  buttonClassName = '',
  align = 'left',
}: EventPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      setTimeout(() => searchInputRef.current?.focus(), 0);
    }
  }, [open]);

  const selectedEvent = useMemo(
    () => events.find((e) => e.id === value) || null,
    [events, value]
  );

  const filteredEvents = useMemo(() => {
    const q = query.toLowerCase().trim();
    const list = [...events].sort((a, b) => {
      const dateA = a.eventDate || a.createdAt || '';
      const dateB = b.eventDate || b.createdAt || '';
      return String(dateB).localeCompare(String(dateA));
    });
    if (!q) return list;
    return list.filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        (e.location || '').toLowerCase().includes(q) ||
        (e.eventDate || '').toLowerCase().includes(q) ||
        (e.defaultSequenceName || '').toLowerCase().includes(q)
    );
  }, [events, query]);

  const triggerLabel = useMemo(() => {
    if (selectedEvent) return selectedEvent.name;
    if (mode === 'filter') {
      if (value === 'none') return 'No Event Assigned';
      return placeholder || 'All Events';
    }
    return placeholder || 'No Event (General Lead)';
  }, [selectedEvent, mode, value, placeholder]);

  const isActiveFilter = mode === 'filter' && value !== 'all';

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => {
          setQuery('');
          setOpen((v) => !v);
        }}
        className={`flex items-center justify-between gap-1.5 rounded-md border px-2.5 py-1.5 text-xs transition-colors cursor-pointer ${
          isActiveFilter
            ? 'border-[#ff7a59] bg-[#fff5f2] text-[#d95838] font-semibold'
            : 'border-[#cbd8eb] bg-white text-[#33475b] hover:border-[#9fb3c8]'
        } ${buttonClassName}`}
      >
        <span className="flex items-center gap-1.5 min-w-0">
          <CalendarDays className={`h-3.5 w-3.5 shrink-0 ${isActiveFilter ? 'text-[#ff7a59]' : 'text-[#7c98b6]'}`} />
          <span className="truncate">{triggerLabel}</span>
        </span>
        <ChevronDown className="h-3 w-3 shrink-0 text-[#7c98b6]" />
      </button>

      {open && (
        <div
          className={`absolute ${align === 'right' ? 'right-0' : 'left-0'} mt-1 w-72 rounded-lg border border-[#dfe3eb] bg-white shadow-xl z-50 overflow-hidden`}
        >
          {/* Search input inside picker */}
          <div className="flex items-center gap-2 border-b border-[#eaf0f6] px-2.5 py-2 bg-[#f8fafc]">
            <Search className="h-3.5 w-3.5 text-[#7c98b6] shrink-0" />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${events.length} event${events.length === 1 ? '' : 's'}...`}
              className="w-full bg-transparent text-xs text-[#33475b] placeholder:text-[#7c98b6] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="text-[#7c98b6] hover:text-[#2d3e50]"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          <div className="max-h-64 overflow-y-auto p-1 text-xs">
            {mode === 'filter' ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onChange('all');
                    setOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded text-left hover:bg-[#f5f8fa] ${
                    value === 'all' ? 'bg-[#fff5f2] text-[#ff7a59] font-bold' : 'text-[#33475b] font-medium'
                  }`}
                >
                  <span>All Events</span>
                  {value === 'all' && <Check className="h-3.5 w-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onChange('none');
                    setOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded text-left hover:bg-[#f5f8fa] ${
                    value === 'none' ? 'bg-[#fff5f2] text-[#ff7a59] font-bold' : 'text-[#516f90]'
                  }`}
                >
                  <span>No Event Assigned</span>
                  {value === 'none' && <Check className="h-3.5 w-3.5" />}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded text-left hover:bg-[#f5f8fa] ${
                  !value ? 'bg-[#fff5f2] text-[#ff7a59] font-bold' : 'text-[#516f90]'
                }`}
              >
                <span>No Event (General Lead)</span>
                {!value && <Check className="h-3.5 w-3.5" />}
              </button>
            )}

            {events.length > 0 && <div className="my-1 border-t border-[#f0f4f8]" />}

            {filteredEvents.length === 0 ? (
              <div className="px-3 py-4 text-center text-[11px] text-[#7c98b6]">
                {events.length === 0 ? 'No events created yet.' : `No events matching "${query}"`}
              </div>
            ) : (
              filteredEvents.map((ev) => {
                const isSelected = value === ev.id;
                const count = countsByEventId?.get(ev.id);
                return (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => {
                      onChange(ev.id);
                      setOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded text-left hover:bg-[#f5f8fa] ${
                      isSelected ? 'bg-[#fff5f2] text-[#ff7a59]' : 'text-[#33475b]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className={`truncate ${isSelected ? 'font-bold' : 'font-semibold'}`}>{ev.name}</p>
                      {(ev.eventDate || ev.location || ev.defaultSequenceName) && (
                        <p className="text-[10px] text-[#7c98b6] truncate">
                          {[ev.eventDate, ev.location, ev.defaultSequenceName ? `Seq: ${ev.defaultSequenceName}` : null]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {count !== undefined && (
                        <span className="rounded-full bg-[#eaf0f6] px-1.5 py-0.2 text-[10px] font-bold text-[#516f90]">
                          {count}
                        </span>
                      )}
                      {isSelected && <Check className="h-3.5 w-3.5 text-[#ff7a59]" />}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {onCreateNew && (
            <div className="border-t border-[#eaf0f6] bg-[#f8fafc] p-1.5">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onCreateNew();
                }}
                className="w-full flex items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-bold text-[#ff7a59] hover:bg-[#fff5f2] transition-colors cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Create New Event</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
