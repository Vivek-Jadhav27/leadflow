'use client';

import React, { Suspense, use, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CalendarDays,
  Edit2,
  GitBranch,
  Layers,
  MapPin,
  Play,
  UserPlus,
} from 'lucide-react';
import { useCRM } from '@/hooks/useCRM';
import { useAuthContext } from '@/context/AuthProvider';
import { ROUTES } from '@/constants/routes';
import { Button } from '@/components/ui/button';
import { LeadsWorkspace } from '@/components/leads/LeadsWorkspace';
import { EventFormModal } from '@/components/events/EventFormModal';
import { AddExistingLeadsModal } from '@/components/events/AddExistingLeadsModal';
import { AdminOnlyNotice } from '@/components/events/AdminOnlyNotice';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { isLeadVisibleToUser } from '@/utils/leadAccess';

export default function EventDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { events, leads, sequences, loading, bulkAssignSequence } = useCRM();
  const { user, isAdmin, canAccessEvents, role, currentWorkspace } = useAuthContext();
  const isOwnerOrAdmin = isAdmin || user?.role === 'admin' || role === 'admin';
  const hasEventsAccess = isOwnerOrAdmin || canAccessEvents;

  const [editOpen, setEditOpen] = useState(false);
  const [addExistingOpen, setAddExistingOpen] = useState(false);
  const [confirmEnrollOpen, setConfirmEnrollOpen] = useState(false);
  const [isEnrolling, setIsEnrolling] = useState(false);

  const event = useMemo(() => events.find((e) => e.id === id) || null, [events, id]);

  const eventLeads = useMemo(
    () =>
      leads.filter(
        (l) =>
          l.eventId === id &&
          l.disposition !== 'archived' &&
          isLeadVisibleToUser(l, user, isAdmin, currentWorkspace?.workspaceId)
      ),
    [leads, id, user, isAdmin, currentWorkspace?.workspaceId]
  );

  const linkedSequence = useMemo(
    () =>
      event?.defaultSequenceId
        ? sequences.find((s) => s.id === event.defaultSequenceId) || null
        : null,
    [event, sequences]
  );

  const unassignedEventLeads = useMemo(
    () => eventLeads.filter((l) => !l.sequenceId),
    [eventLeads]
  );

  const stats = useMemo(() => {
    const inSequence = eventLeads.filter(
      (l) => l.sequenceId && l.outreachStatus !== 'completed' && l.outreachStatus !== 'stopped'
    ).length;
    const connected = eventLeads.filter((l) => l.connectionStatus === 'connected').length;
    const replied = eventLeads.filter(
      (l) => l.outreachStatus === 'replied' || l.disposition === 'meeting_booked'
    ).length;
    const meetings = eventLeads.filter(
      (l) => l.disposition === 'meeting_booked' || l.outcome === 'Meeting Booked'
    ).length;
    return { inSequence, connected, replied, meetings };
  }, [eventLeads]);

  if (!hasEventsAccess) {
    return <AdminOnlyNotice />;
  }

  if (!event && !loading) {
    return (
      <div className="rounded-xl border border-[#dfe3eb] bg-white p-10 text-center space-y-3">
        <CalendarDays className="h-8 w-8 text-[#7c98b6] mx-auto" />
        <h2 className="text-base font-bold text-[#2d3e50]">Event not found</h2>
        <p className="text-xs text-[#7c98b6]">
          This event may have been deleted or belongs to another workspace.
        </p>
        <Link
          href={ROUTES.EVENTS}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#ff7a59] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#e06646]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Events</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <Link
            href={ROUTES.EVENTS}
            className="inline-flex items-center gap-1.5 font-semibold text-[#516f90] hover:text-[#ff7a59]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>All Events</span>
          </Link>
          <span className="text-[#cbd6e2]">/</span>
          <span className="font-bold text-[#2d3e50]">{event?.name || 'Loading event...'}</span>
        </div>

        <Link
          href={`${ROUTES.LEADS}?eventId=${encodeURIComponent(id)}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0091ae] hover:underline"
        >
          <Layers className="h-3.5 w-3.5" />
          <span>Open filtered in All Leads</span>
        </Link>
      </div>

      {/* Event Summary Card */}
      {event && (
        <div className="rounded-xl border border-[#dfe3eb] bg-white p-5 shadow-xs space-y-4">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2.5 flex-wrap">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#fff5f2] text-[#ff7a59]">
                  <CalendarDays className="h-4 w-4" />
                </div>
                <h2 className="text-lg font-bold text-[#2d3e50]">{event.name}</h2>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                    event.status === 'active'
                      ? 'bg-[#def3e9] text-[#00a389]'
                      : event.status === 'completed'
                        ? 'bg-[#e7f7fa] text-[#0091ae]'
                        : 'bg-[#f5f8fa] text-[#7c98b6]'
                  }`}
                >
                  {event.status}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs text-[#516f90] pl-10">
                {event.eventDate && (
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays className="h-3.5 w-3.5 text-[#7c98b6]" />
                    {event.eventDate}
                  </span>
                )}
                {event.location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-[#7c98b6]" />
                    {event.location}
                  </span>
                )}
                {event.defaultSequenceId && (
                  <Link
                    href={ROUTES.SEQUENCE_DETAIL(event.defaultSequenceId)}
                    className="inline-flex items-center gap-1 font-semibold text-[#0091ae] hover:underline"
                  >
                    <GitBranch className="h-3.5 w-3.5" />
                    <span>
                      Sequence: {linkedSequence?.name || event.defaultSequenceName || 'Linked'}
                    </span>
                  </Link>
                )}
              </div>

              {event.description && (
                <p className="text-xs text-[#516f90] pl-10 pt-1 max-w-3xl">{event.description}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {linkedSequence && unassignedEventLeads.length > 0 && (
                <Button
                  size="sm"
                  onClick={() => setConfirmEnrollOpen(true)}
                  className="h-8 gap-1.5 bg-[#0091ae] hover:bg-[#007a93] text-white text-xs font-bold"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>
                    Enroll {unassignedEventLeads.length} Unassigned Lead
                    {unassignedEventLeads.length === 1 ? '' : 's'}
                  </span>
                </Button>
              )}

              <Button
                variant="outline"
                size="sm"
                onClick={() => setAddExistingOpen(true)}
                className="h-8 gap-1.5 text-xs text-[#33475b] border-[#cbd8eb]"
              >
                <UserPlus className="h-3.5 w-3.5 text-[#ff7a59]" />
                <span>Add Existing Leads</span>
              </Button>

              <Button
                variant="outline"
                size="sm"
                onClick={() => setEditOpen(true)}
                className="h-8 gap-1.5 text-xs text-[#33475b] border-[#cbd8eb]"
              >
                <Edit2 className="h-3.5 w-3.5 text-[#7c98b6]" />
                <span>Edit Event</span>
              </Button>
            </div>
          </div>

          {/* Event Lead Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-3 border-t border-[#f0f4f8]">
            <div className="rounded-lg bg-[#f8fafc] border border-[#eaf0f6] px-3 py-2">
              <p className="text-[10px] font-bold uppercase text-[#7c98b6]">Event Leads</p>
              <p className="text-base font-bold text-[#2d3e50]">{eventLeads.length}</p>
            </div>
            <div className="rounded-lg bg-[#f8fafc] border border-[#eaf0f6] px-3 py-2">
              <p className="text-[10px] font-bold uppercase text-[#7c98b6]">In Sequence</p>
              <p className="text-base font-bold text-[#0091ae]">{stats.inSequence}</p>
            </div>
            <div className="rounded-lg bg-[#f8fafc] border border-[#eaf0f6] px-3 py-2">
              <p className="text-[10px] font-bold uppercase text-[#7c98b6]">Connected</p>
              <p className="text-base font-bold text-[#00a389]">{stats.connected}</p>
            </div>
            <div className="rounded-lg bg-[#f8fafc] border border-[#eaf0f6] px-3 py-2">
              <p className="text-[10px] font-bold uppercase text-[#7c98b6]">Replied</p>
              <p className="text-base font-bold text-[#2d3e50]">{stats.replied}</p>
            </div>
            <div className="rounded-lg bg-[#f8fafc] border border-[#eaf0f6] px-3 py-2">
              <p className="text-[10px] font-bold uppercase text-[#7c98b6]">Meetings Booked</p>
              <p className="text-base font-bold text-[#ff7a59]">{stats.meetings}</p>
            </div>
          </div>
        </div>
      )}

      {/* Event-locked Leads Table */}
      <Suspense fallback={<div className="p-6 text-xs text-[#7c98b6]">Loading event leads...</div>}>
        <LeadsWorkspace lockedEventId={id} />
      </Suspense>

      <EventFormModal
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        eventToEdit={event}
      />

      {event && (
        <AddExistingLeadsModal
          isOpen={addExistingOpen}
          onClose={() => setAddExistingOpen(false)}
          event={event}
        />
      )}

      <ConfirmDialog
        isOpen={confirmEnrollOpen}
        title="Enroll Event Leads in Sequence"
        description={`Enroll ${unassignedEventLeads.length} unassigned lead${
          unassignedEventLeads.length === 1 ? '' : 's'
        } from "${event?.name}" into "${linkedSequence?.name || event?.defaultSequenceName}"?`}
        confirmLabel="Enroll Leads"
        confirmVariant="secondary"
        isLoading={isEnrolling}
        onConfirm={async () => {
          if (!linkedSequence) return;
          setIsEnrolling(true);
          try {
            await bulkAssignSequence(
              unassignedEventLeads.map((l) => l.id),
              linkedSequence.id
            );
          } finally {
            setIsEnrolling(false);
            setConfirmEnrollOpen(false);
          }
        }}
        onClose={() => {
          if (!isEnrolling) setConfirmEnrollOpen(false);
        }}
      />
    </div>
  );
}
