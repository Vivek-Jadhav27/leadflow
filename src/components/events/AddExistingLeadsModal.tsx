'use client';

import React, { useMemo, useState } from 'react';
import { CalendarDays, Check, Search, UserPlus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useCRM } from '@/hooks/useCRM';
import { useAuthContext } from '@/context/AuthProvider';
import { isLeadVisibleToUser } from '@/utils/leadAccess';
import type { CrmEvent } from '@/types/crm';

interface AddExistingLeadsModalProps {
  isOpen: boolean;
  onClose: () => void;
  event: CrmEvent;
}

export function AddExistingLeadsModal({ isOpen, onClose, event }: AddExistingLeadsModalProps) {
  if (!isOpen) return null;
  return <AddExistingLeadsModalInner key={event.id} onClose={onClose} event={event} />;
}

function AddExistingLeadsModalInner({
  onClose,
  event,
}: Omit<AddExistingLeadsModalProps, 'isOpen'>) {
  const { leads, events, bulkAssignEvent } = useCRM();
  const { user, isAdmin, currentWorkspace } = useAuthContext();

  const [query, setQuery] = useState('');
  const [onlyUnassignedEvent, setOnlyUnassignedEvent] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const eventNameMap = useMemo(() => {
    const map = new Map<string, string>();
    events.forEach((ev) => map.set(ev.id, ev.name));
    return map;
  }, [events]);

  const candidateLeads = useMemo(() => {
    const q = query.toLowerCase().trim();
    return leads.filter((l) => {
      if (l.disposition === 'archived') return false;
      if (!isLeadVisibleToUser(l, user, isAdmin, currentWorkspace?.workspaceId)) return false;
      if (l.eventId === event.id) return false;
      if (onlyUnassignedEvent && l.eventId) return false;
      if (!q) return true;
      const fullName = `${l.firstName} ${l.lastName}`.toLowerCase();
      const evName = (l.eventId ? eventNameMap.get(l.eventId) || l.eventName || '' : '').toLowerCase();
      return (
        fullName.includes(q) ||
        l.company.toLowerCase().includes(q) ||
        l.jobTitle.toLowerCase().includes(q) ||
        (l.email || '').toLowerCase().includes(q) ||
        evName.includes(q)
      );
    });
  }, [leads, user, isAdmin, currentWorkspace?.workspaceId, event.id, onlyUnassignedEvent, query, eventNameMap]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const allFilteredSelected =
    candidateLeads.length > 0 && candidateLeads.every((l) => selectedSet.has(l.id));

  const toggleAllFiltered = () => {
    const filteredIds = candidateLeads.map((l) => l.id);
    if (allFilteredSelected) {
      const drop = new Set(filteredIds);
      setSelectedIds((prev) => prev.filter((id) => !drop.has(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...filteredIds])));
    }
  };

  const toggleOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleAdd = async () => {
    if (selectedIds.length === 0) return;
    setIsSubmitting(true);
    try {
      const res = await bulkAssignEvent(selectedIds, event.id);
      if (res) onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4">
      <div className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-xl border border-[#dfe3eb] bg-white shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#dfe3eb] bg-[#f8fafc]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#fff5f2] text-[#ff7a59]">
              <UserPlus className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#2d3e50]">
                Add Existing Leads to {event.name}
              </h3>
              <p className="text-[11px] text-[#7c98b6]">
                Select leads already in All Leads to include them in this event.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded text-[#7c98b6] hover:text-[#2d3e50] hover:bg-[#eaf0f6]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Search & Filter */}
        <div className="p-4 border-b border-[#eaf0f6] space-y-2.5 bg-white">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#7c98b6]" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search existing leads by name, company, title, or current event..."
                className="w-full rounded-md border border-[#cbd8eb] bg-[#f5f8fa] pl-9 pr-3 py-1.5 text-xs text-[#33475b] placeholder:text-[#7c98b6] focus:outline-none focus:border-[#ff7a59]"
              />
            </div>

            <label className="inline-flex items-center gap-1.5 text-xs text-[#516f90] font-medium cursor-pointer shrink-0 select-none">
              <input
                type="checkbox"
                checked={onlyUnassignedEvent}
                onChange={(e) => setOnlyUnassignedEvent(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-[#ff7a59] focus:ring-[#ff7a59]"
              />
              <span>Only leads with no event</span>
            </label>
          </div>

          <div className="flex items-center justify-between text-[11px] text-[#516f90]">
            <span>{candidateLeads.length} matching lead(s)</span>
            {candidateLeads.length > 0 && (
              <button
                type="button"
                onClick={toggleAllFiltered}
                className="font-bold text-[#0091ae] hover:underline cursor-pointer"
              >
                {allFilteredSelected ? 'Deselect all shown' : `Select all ${candidateLeads.length} shown`}
              </button>
            )}
          </div>
        </div>

        {/* Leads List */}
        <div className="flex-1 overflow-y-auto divide-y divide-[#f0f4f8] p-2">
          {candidateLeads.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#7c98b6]">
              No matching leads available to add.
            </div>
          ) : (
            candidateLeads.map((lead) => {
              const checked = selectedSet.has(lead.id);
              const existingEventName = lead.eventId
                ? eventNameMap.get(lead.eventId) || lead.eventName || null
                : null;

              return (
                <label
                  key={lead.id}
                  className={`flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg cursor-pointer transition-colors ${
                    checked ? 'bg-[#fff5f2]' : 'hover:bg-[#f8fafc]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleOne(lead.id)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-[#ff7a59] focus:ring-[#ff7a59] cursor-pointer shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#2d3e50] truncate">
                        {lead.firstName} {lead.lastName}
                      </p>
                      <p className="text-[11px] text-[#7c98b6] truncate">
                        {lead.jobTitle} · <span className="font-medium text-[#516f90]">{lead.company}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {lead.sequenceName && (
                      <span className="hidden sm:inline-block rounded bg-[#f5f8fa] border border-[#dfe3eb] px-2 py-0.5 text-[10px] font-medium text-[#516f90] max-w-[140px] truncate">
                        {lead.sequenceName}
                      </span>
                    )}
                    {existingEventName && (
                      <span className="inline-flex items-center gap-1 rounded bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-semibold text-amber-800 max-w-[140px] truncate">
                        <CalendarDays className="h-2.5 w-2.5 shrink-0" />
                        <span className="truncate">{existingEventName}</span>
                      </span>
                    )}
                  </div>
                </label>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-5 py-3.5 border-t border-[#dfe3eb] bg-[#f8fafc]">
          <span className="text-xs font-semibold text-[#516f90]">
            {selectedIds.length} lead{selectedIds.length === 1 ? '' : 's'} selected
          </span>

          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onClose} className="text-xs">
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={selectedIds.length === 0 || isSubmitting}
              onClick={handleAdd}
              className="bg-[#ff7a59] hover:bg-[#e06646] text-white font-bold text-xs gap-1.5"
            >
              <Check className="h-3.5 w-3.5" />
              <span>
                {isSubmitting
                  ? 'Adding...'
                  : `Add ${selectedIds.length || ''} Lead${selectedIds.length === 1 ? '' : 's'} to Event`}
              </span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
