'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CalendarDays,
  Plus,
  Search,
  MapPin,
  GitBranch,
  Users,
  ArrowRight,
  Edit2,
  Trash2,
  Layers,
} from 'lucide-react';
import { useCRM } from '@/hooks/useCRM';
import { useAuthContext } from '@/context/AuthProvider';
import { ROUTES } from '@/constants/routes';
import { Button } from '@/components/ui/button';
import { EventFormModal } from '@/components/events/EventFormModal';
import { AdminOnlyNotice } from '@/components/events/AdminOnlyNotice';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { isLeadVisibleToUser } from '@/utils/leadAccess';
import type { CrmEvent } from '@/types/crm';

export default function EventsPage() {
  const { events, leads, sequences, deleteEvent } = useCRM();
  const { user, isAdmin, canAccessEvents, role, currentWorkspace } = useAuthContext();
  const isOwnerOrAdmin = isAdmin || user?.role === 'admin' || role === 'admin';
  const hasEventsAccess = isOwnerOrAdmin || canAccessEvents;

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'completed' | 'archived'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'eventDate' | 'leadsCount' | 'name'>('newest');

  const [formOpen, setFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CrmEvent | null>(null);
  const [deletingEvent, setDeletingEvent] = useState<CrmEvent | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const visibleLeads = useMemo(
    () =>
      leads.filter(
        (l) =>
          l.disposition !== 'archived' &&
          isLeadVisibleToUser(l, user, isAdmin, currentWorkspace?.workspaceId)
      ),
    [leads, user, isAdmin, currentWorkspace?.workspaceId]
  );

  const statsByEventId = useMemo(() => {
    const map = new Map<
      string,
      { total: number; inSequence: number; replied: number; meetings: number }
    >();
    visibleLeads.forEach((l) => {
      if (!l.eventId) return;
      const cur = map.get(l.eventId) || { total: 0, inSequence: 0, replied: 0, meetings: 0 };
      cur.total += 1;
      if (l.sequenceId && l.outreachStatus !== 'completed' && l.outreachStatus !== 'stopped') {
        cur.inSequence += 1;
      }
      if (l.outreachStatus === 'replied' || l.disposition === 'meeting_booked') {
        cur.replied += 1;
      }
      if (l.disposition === 'meeting_booked' || l.outcome === 'Meeting Booked') {
        cur.meetings += 1;
      }
      map.set(l.eventId, cur);
    });
    return map;
  }, [visibleLeads]);

  const sequenceMap = useMemo(() => {
    const m = new Map<string, string>();
    sequences.forEach((s) => m.set(s.id, s.name));
    return m;
  }, [sequences]);

  const filteredEvents = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return events
      .filter((ev) => {
        if (statusFilter !== 'all' && ev.status !== statusFilter) return false;
        if (!q) return true;
        const seqName = ev.defaultSequenceId
          ? sequenceMap.get(ev.defaultSequenceId) || ev.defaultSequenceName || ''
          : '';
        return (
          ev.name.toLowerCase().includes(q) ||
          (ev.location || '').toLowerCase().includes(q) ||
          (ev.description || '').toLowerCase().includes(q) ||
          seqName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'name') return a.name.localeCompare(b.name);
        if (sortBy === 'eventDate') {
          return String(b.eventDate || '').localeCompare(String(a.eventDate || ''));
        }
        if (sortBy === 'leadsCount') {
          const countA = statsByEventId.get(a.id)?.total || 0;
          const countB = statsByEventId.get(b.id)?.total || 0;
          return countB - countA;
        }
        return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
      });
  }, [events, statusFilter, searchQuery, sequenceMap, sortBy, statsByEventId]);

  const totalEventLeads = useMemo(
    () => visibleLeads.filter((l) => Boolean(l.eventId)).length,
    [visibleLeads]
  );

  const handleDeleteConfirm = async () => {
    if (!deletingEvent) return;
    setIsDeleting(true);
    try {
      await deleteEvent(deletingEvent.id);
    } finally {
      setIsDeleting(false);
      setDeletingEvent(null);
    }
  };

  if (!hasEventsAccess) {
    return <AdminOnlyNotice />;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-[#dfe3eb]">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#2d3e50]">
            Events &amp; Event Lead Lists
          </h1>
          <p className="text-xs text-[#516f90] mt-0.5">
            Organize leads by event with dedicated outreach sequences. Event leads also appear in All Leads.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href={ROUTES.LEADS}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#dfe3eb] bg-white px-3 py-1.5 text-xs font-semibold text-[#516f90] hover:bg-[#f5f8fa]"
          >
            <Layers className="h-3.5 w-3.5 text-[#7c98b6]" />
            <span>All Leads ({visibleLeads.length})</span>
          </Link>

          <Button
            size="sm"
            onClick={() => {
              setEditingEvent(null);
              setFormOpen(true);
            }}
            className="h-8 gap-1.5 bg-[#ff7a59] hover:bg-[#e06646] text-white text-xs font-bold shadow-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Create Event</span>
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-lg border border-[#dfe3eb] bg-white p-4 shadow-xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#7c98b6]">Total Events</p>
          <p className="text-2xl font-bold text-[#2d3e50] mt-1">{events.length}</p>
        </div>
        <div className="rounded-lg border border-[#dfe3eb] bg-white p-4 shadow-xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#7c98b6]">Active Events</p>
          <p className="text-2xl font-bold text-[#00a389] mt-1">
            {events.filter((e) => e.status === 'active').length}
          </p>
        </div>
        <div className="rounded-lg border border-[#dfe3eb] bg-white p-4 shadow-xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#7c98b6]">
            Leads Tagged to Events
          </p>
          <p className="text-2xl font-bold text-[#ff7a59] mt-1">{totalEventLeads}</p>
        </div>
      </div>

      {/* Search & Filters Bar */}
      <div className="rounded-lg border border-[#dfe3eb] bg-white p-3 shadow-xs flex flex-col md:flex-row md:items-center gap-2.5">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#7c98b6]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search events by name, location, description, or linked sequence..."
            className="w-full rounded-md border border-[#cbd8eb] bg-[#f5f8fa] pl-9 pr-3 py-1.5 text-xs text-[#33475b] placeholder:text-[#7c98b6] focus:outline-none focus:border-[#ff7a59]"
          />
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="inline-flex rounded-md border border-[#dfe3eb] bg-[#f5f8fa] p-0.5 text-xs">
            {(['all', 'active', 'completed', 'archived'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 rounded-sm capitalize font-semibold transition-colors cursor-pointer ${
                  statusFilter === st
                    ? 'bg-white text-[#ff7a59] shadow-2xs'
                    : 'text-[#516f90] hover:text-[#2d3e50]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="rounded-md border border-[#cbd8eb] bg-white px-2.5 py-1.5 text-xs text-[#33475b] focus:outline-none"
          >
            <option value="newest">Sort: Recently Added</option>
            <option value="eventDate">Sort: Event Date</option>
            <option value="leadsCount">Sort: Most Leads</option>
            <option value="name">Sort: Name (A-Z)</option>
          </select>
        </div>
      </div>

      {/* Events List */}
      {filteredEvents.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#cbd8eb] bg-white p-12 text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#fff5f2] text-[#ff7a59]">
            <CalendarDays className="h-6 w-6" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-[#2d3e50]">
              {events.length === 0 ? 'No events created yet' : 'No matching events found'}
            </h3>
            <p className="text-xs text-[#7c98b6] mt-1 max-w-md mx-auto">
              {events.length === 0
                ? 'Create an event for each webinar, conference, or campaign so you can isolate its leads and run an event-specific sequence.'
                : 'Try adjusting your search query or status filter.'}
            </p>
          </div>
          {events.length === 0 && (
            <Button
              size="sm"
              onClick={() => {
                setEditingEvent(null);
                setFormOpen(true);
              }}
              className="bg-[#ff7a59] hover:bg-[#e06646] text-white font-bold text-xs gap-1.5"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create First Event</span>
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredEvents.map((ev) => {
            const st = statsByEventId.get(ev.id) || {
              total: 0,
              inSequence: 0,
              replied: 0,
              meetings: 0,
            };
            const seqName = ev.defaultSequenceId
              ? sequenceMap.get(ev.defaultSequenceId) || ev.defaultSequenceName || 'Linked Sequence'
              : null;
            const canDelete = isAdmin || (user?.uid && ev.createdByUid === user.uid);

            return (
              <div
                key={ev.id}
                className="rounded-xl border border-[#dfe3eb] bg-white p-5 shadow-xs hover:border-[#cbd8eb] hover:shadow-sm transition-all flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Link
                          href={ROUTES.EVENT_DETAIL(ev.id)}
                          className="text-sm font-bold text-[#2d3e50] hover:text-[#ff7a59] truncate"
                        >
                          {ev.name}
                        </Link>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            ev.status === 'active'
                              ? 'bg-[#def3e9] text-[#00a389]'
                              : ev.status === 'completed'
                                ? 'bg-[#e7f7fa] text-[#0091ae]'
                                : 'bg-[#f5f8fa] text-[#7c98b6]'
                          }`}
                        >
                          {ev.status}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#7c98b6] mt-1">
                        {ev.eventDate && (
                          <span className="inline-flex items-center gap-1">
                            <CalendarDays className="h-3 w-3" />
                            {ev.eventDate}
                          </span>
                        )}
                        {ev.location && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3" />
                            {ev.location}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingEvent(ev);
                          setFormOpen(true);
                        }}
                        className="p-1.5 rounded text-[#7c98b6] hover:text-[#2d3e50] hover:bg-[#f5f8fa]"
                        title="Edit Event"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => setDeletingEvent(ev)}
                          className="p-1.5 rounded text-[#7c98b6] hover:text-rose-600 hover:bg-rose-50"
                          title="Delete Event"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {ev.description && (
                    <p className="text-xs text-[#516f90] line-clamp-2">{ev.description}</p>
                  )}

                  {/* Linked Sequence */}
                  <div className="rounded-lg bg-[#f8fafc] border border-[#eaf0f6] px-3 py-2 text-[11px]">
                    <span className="text-[#7c98b6] font-medium block">Default Sequence</span>
                    {ev.defaultSequenceId && seqName ? (
                      <Link
                        href={ROUTES.SEQUENCE_DETAIL(ev.defaultSequenceId)}
                        className="inline-flex items-center gap-1 font-semibold text-[#0091ae] hover:underline mt-0.5 truncate max-w-full"
                      >
                        <GitBranch className="h-3 w-3 shrink-0" />
                        <span className="truncate">{seqName}</span>
                      </Link>
                    ) : (
                      <span className="text-[#7c98b6] italic">Not set (choose per lead)</span>
                    )}
                  </div>

                  {/* Lead Breakdown */}
                  <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                    <div className="rounded-md bg-[#f5f8fa] py-1.5 px-2">
                      <p className="text-[10px] text-[#7c98b6] font-semibold">Leads</p>
                      <p className="text-sm font-bold text-[#2d3e50]">{st.total}</p>
                    </div>
                    <div className="rounded-md bg-[#f5f8fa] py-1.5 px-2">
                      <p className="text-[10px] text-[#7c98b6] font-semibold">In Sequence</p>
                      <p className="text-sm font-bold text-[#0091ae]">{st.inSequence}</p>
                    </div>
                    <div className="rounded-md bg-[#f5f8fa] py-1.5 px-2">
                      <p className="text-[10px] text-[#7c98b6] font-semibold">Meetings</p>
                      <p className="text-sm font-bold text-[#00a389]">{st.meetings}</p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-[#f0f4f8]">
                  <Link
                    href={`${ROUTES.LEADS}?eventId=${encodeURIComponent(ev.id)}`}
                    className="text-[11px] font-semibold text-[#516f90] hover:text-[#2d3e50] hover:underline"
                  >
                    Filter in All Leads
                  </Link>

                  <Link
                    href={ROUTES.EVENT_DETAIL(ev.id)}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#fff5f2] border border-[#ffd8cd] px-3 py-1.5 text-xs font-bold text-[#d95838] hover:bg-[#ffe8e1] transition-colors"
                  >
                    <Users className="h-3.5 w-3.5" />
                    <span>Open Event Leads</span>
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <EventFormModal
        isOpen={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingEvent(null);
        }}
        eventToEdit={editingEvent}
      />

      <ConfirmDialog
        isOpen={!!deletingEvent}
        title="Delete Event"
        description={`Delete "${deletingEvent?.name}"? All leads tagged to this event will stay safely in All Leads with their event tag cleared.`}
        confirmLabel="Delete Event"
        isLoading={isDeleting}
        onConfirm={handleDeleteConfirm}
        onClose={() => setDeletingEvent(null)}
      />
    </div>
  );
}
