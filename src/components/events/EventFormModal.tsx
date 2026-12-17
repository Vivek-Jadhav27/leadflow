'use client';

import React, { useState } from 'react';
import { CalendarDays, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useCRM } from '@/hooks/useCRM';
import { useAuthContext } from '@/context/AuthProvider';
import type { CrmEvent } from '@/types/crm';

interface EventFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  eventToEdit?: CrmEvent | null;
  onSaved?: (event: CrmEvent) => void;
}

export function EventFormModal({ isOpen, onClose, eventToEdit, onSaved }: EventFormModalProps) {
  if (!isOpen) return null;
  return (
    <EventFormModalInner
      key={eventToEdit?.id || 'new'}
      onClose={onClose}
      eventToEdit={eventToEdit}
      onSaved={onSaved}
    />
  );
}

function EventFormModalInner({
  onClose,
  eventToEdit,
  onSaved,
}: Omit<EventFormModalProps, 'isOpen'>) {
  const { sequences, saveEvent } = useCRM();
  const { user, isAdmin } = useAuthContext();

  const [name, setName] = useState(eventToEdit?.name || '');
  const [eventDate, setEventDate] = useState(eventToEdit?.eventDate || '');
  const [location, setLocation] = useState(eventToEdit?.location || '');
  const [description, setDescription] = useState(eventToEdit?.description || '');
  const [defaultSequenceId, setDefaultSequenceId] = useState(eventToEdit?.defaultSequenceId || '');
  const [status, setStatus] = useState<CrmEvent['status']>(eventToEdit?.status || 'active');
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const availableSequences = React.useMemo(() => {
    return sequences.filter((s) => {
      if (s.isCustom || s.id?.startsWith('seq_custom_')) return false;
      if (isAdmin) return true;
      const isCreator =
        (user?.uid && s.createdByUid === user.uid) ||
        (user?.email && s.createdBy?.toLowerCase().trim() === user.email.toLowerCase().trim());
      const isApproved = s.approvalStatus === 'approved';
      const matchesRole = !s.targetRole || s.targetRole === 'all' || s.targetRole === user?.role;
      return isCreator || (isApproved && matchesRole);
    });
  }, [sequences, isAdmin, user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Event name is required.');
      return;
    }
    setError(null);
    setIsSaving(true);
    try {
      const saved = await saveEvent({
        ...(eventToEdit?.id ? { id: eventToEdit.id } : {}),
        name: name.trim(),
        eventDate: eventDate.trim() || null,
        location: location.trim() || null,
        description: description.trim() || null,
        defaultSequenceId: defaultSequenceId || null,
        status,
      });
      if (!saved) return;
      onSaved?.(saved);
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4">
      <div className="w-full max-w-md rounded-xl border border-[#dfe3eb] bg-white shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#dfe3eb] bg-[#f8fafc]">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#fff5f2] text-[#ff7a59]">
              <CalendarDays className="h-4 w-4" />
            </div>
            <h3 className="text-sm font-bold text-[#2d3e50]">
              {eventToEdit ? 'Edit Event' : 'Create New Event'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded text-[#7c98b6] hover:text-[#2d3e50] hover:bg-[#eaf0f6]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          {error && (
            <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700 font-medium">
              {error}
            </div>
          )}

          <div className="space-y-1">
            <label className="font-bold text-[#33475b] block">
              Event Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. SaaS Growth Summit 2026"
              className="w-full rounded-md border border-[#cbd8eb] px-3 py-1.5 text-xs text-[#33475b] focus:outline-none focus:border-[#ff7a59]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="font-bold text-[#33475b] block">Event Date</label>
              <input
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="w-full rounded-md border border-[#cbd8eb] px-3 py-1.5 text-xs text-[#33475b] focus:outline-none focus:border-[#ff7a59]"
              />
            </div>

            <div className="space-y-1">
              <label className="font-bold text-[#33475b] block">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as CrmEvent['status'])}
                className="w-full rounded-md border border-[#cbd8eb] px-3 py-1.5 text-xs bg-white text-[#33475b] focus:outline-none focus:border-[#ff7a59]"
              >
                <option value="active">Active</option>
                <option value="completed">Completed</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="font-bold text-[#33475b] block">Location / Format</label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. Bengaluru, Virtual Webinar, Booth #14"
              className="w-full rounded-md border border-[#cbd8eb] px-3 py-1.5 text-xs text-[#33475b] focus:outline-none focus:border-[#ff7a59]"
            />
          </div>

          <div className="space-y-1">
            <label className="font-bold text-[#33475b] flex items-center justify-between">
              <span>Default Event Sequence</span>
              <span className="text-[10px] font-normal text-[#7c98b6]">Recommended</span>
            </label>
            <select
              value={defaultSequenceId}
              onChange={(e) => setDefaultSequenceId(e.target.value)}
              className="w-full rounded-md border border-[#cbd8eb] px-3 py-1.5 text-xs bg-white text-[#33475b] focus:outline-none focus:border-[#ff7a59]"
            >
              <option value="">No default sequence (choose per lead)</option>
              {availableSequences.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.steps?.length || 0} steps)
                </option>
              ))}
            </select>
            <p className="text-[10px] text-[#7c98b6]">
              Leads added or imported for this event will automatically pre-select this sequence.
            </p>
          </div>

          <div className="space-y-1">
            <label className="font-bold text-[#33475b] block">Notes / Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Context about the event or target audience..."
              className="w-full rounded-md border border-[#cbd8eb] px-3 py-1.5 text-xs text-[#33475b] focus:outline-none focus:border-[#ff7a59]"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#eaf0f6]">
            <Button type="button" variant="outline" size="sm" onClick={onClose} className="text-xs">
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={isSaving}
              className="bg-[#ff7a59] hover:bg-[#e06646] text-white font-bold text-xs"
            >
              {isSaving ? 'Saving...' : eventToEdit ? 'Save Event' : 'Create Event'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
