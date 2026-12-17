'use client';

import React, { useState } from 'react';
import { X, AlertCircle, Sparkles, Globe } from 'lucide-react';
import { LinkedinIcon as Linkedin } from '@/components/common/LinkedinIcon';
import { Lead, CrmEvent } from '@/types/crm';
import { useCRM } from '@/hooks/useCRM';
import { useAuthContext } from '@/context/AuthProvider';
import { Button } from '@/components/ui/button';
import { EventPicker } from '@/components/events/EventPicker';
import { EventFormModal } from '@/components/events/EventFormModal';

interface AddLeadDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  leadToEdit?: Lead | null;
  defaultEventId?: string | null;
}

export function AddLeadDrawer({ isOpen, onClose, leadToEdit, defaultEventId }: AddLeadDrawerProps) {
  const { leads, sequences, events, team, createLead, updateLead, bulkAssign, assignSequenceToLead } = useCRM();
  const { user, isAdmin, canAccessEvents, currentWorkspace } = useAuthContext();

  const currentWorkspaceId = currentWorkspace?.workspaceId || user?.workspaceId || null;
  const isIndividualRep = !isAdmin && !!user;
  const currentRepRole = user?.role === 'ae' ? 'Account Executive' : 'Outbound SDR';
  const currentRepName = user?.displayName || user?.email?.split('@')[0] || currentRepRole;
  const currentRepEmail = user?.email || '';
  const currentRepId = user?.uid || (user?.role === 'ae' ? 'ae_current' : 'sdr_current');

  const [activeTab, setActiveTab] = useState<'manual' | 'extension'>('manual');

  // Form fields — strictly matching Chrome Extension fields:
  // firstName, lastName, company, jobTitle, linkedinUrl
  const [firstName, setFirstName] = useState(leadToEdit?.firstName || '');
  const [lastName, setLastName] = useState(leadToEdit?.lastName || '');
  const [company, setCompany] = useState(leadToEdit?.company || '');
  const [jobTitle, setJobTitle] = useState(leadToEdit?.jobTitle || '');
  const [linkedinUrl, setLinkedinUrl] = useState(leadToEdit?.linkedinUrl || '');
  const [sequenceId, setSequenceId] = useState(leadToEdit?.sequenceId || '');
  const [eventId, setEventId] = useState(leadToEdit?.eventId || defaultEventId || '');
  const [isCreateEventOpen, setIsCreateEventOpen] = useState(false);
  const [assignedToId, setAssignedToId] = useState(leadToEdit?.assignedToId || (isIndividualRep ? currentRepId : ''));

  // Errors & Duplicate warning
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);

  const availableSequences = React.useMemo(() => {
    return sequences.filter((s) => {
      if (isAdmin) return true;
      const isCreator = (user?.uid && s.createdByUid === user.uid) ||
        (user?.email && s.createdBy?.toLowerCase().trim() === user.email.toLowerCase().trim());
      const isAdminCreated = s.createdByRole === 'admin' || !s.createdByUid || s.createdBy === 'Workspace Admin' || s.createdBy?.toLowerCase().includes('admin');
      const matchesTargetRole = !s.targetRole || s.targetRole === 'all' || s.targetRole === user?.role;
      return isCreator || (isAdminCreated && matchesTargetRole);
    });
  }, [sequences, isAdmin, user]);

  const sdrTeam = React.useMemo(() => {
    return team.filter((m) => {
      const r = (m.role || '').toLowerCase();
      const n = (m.name || '').toLowerCase();
      return !r.includes('admin') && !r.includes('owner') && !n.includes('admin') && !n.includes('owner');
    });
  }, [team]);

  // Sync state if leadToEdit changes (only on drawer open / lead switch, not on background store updates)
  React.useEffect(() => {
    if (!isOpen) return;
    if (leadToEdit) {
      setFirstName(leadToEdit.firstName);
      setLastName(leadToEdit.lastName);
      setCompany(leadToEdit.company);
      setJobTitle(leadToEdit.jobTitle);
      setLinkedinUrl(leadToEdit.linkedinUrl);
      setSequenceId(leadToEdit.sequenceId || '');
      setEventId(leadToEdit.eventId || '');
      setAssignedToId(leadToEdit.assignedToId || '');
    } else {
      setFirstName('');
      setLastName('');
      setCompany('');
      setJobTitle('');
      setLinkedinUrl('');
      const initialEvent = defaultEventId ? events.find((ev) => ev.id === defaultEventId) : null;
      setEventId(defaultEventId || '');
      setSequenceId(initialEvent?.defaultSequenceId || '');
      setAssignedToId(isIndividualRep ? currentRepId : '');
    }
    setErrors({});
    setDuplicateWarning(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leadToEdit, isOpen, isIndividualRep, currentRepId, defaultEventId]);

  if (!isOpen) return null;

  // Duplicate check logic via LinkedIn URL
  const checkDuplicates = (liUrl: string) => {
    if (leadToEdit) return;
    const normLi = liUrl.toLowerCase().trim();

    const existingLi = normLi ? leads.find((l) => l.linkedinUrl && l.linkedinUrl.toLowerCase() === normLi) : null;
    if (existingLi) {
      setDuplicateWarning(`Decision 1 Flag: Lead with LinkedIn URL already exists (${existingLi.firstName} ${existingLi.lastName} at ${existingLi.company}). Avoid duplicate creation.`);
      return;
    }

    setDuplicateWarning(null);
  };

  const validate = () => {
    const errs: Record<string, string> = {};

    if (!firstName.trim()) errs.firstName = 'First name is required.';
    if (!lastName.trim()) errs.lastName = 'Last name is required.';
    if (!company.trim()) errs.company = 'Company name is required.';
    if (!jobTitle.trim()) errs.jobTitle = 'Job title is required.';

    if (!linkedinUrl.trim()) {
      errs.linkedinUrl = 'LinkedIn profile URL is required.';
    } else if (!linkedinUrl.toLowerCase().includes('linkedin.com/')) {
      errs.linkedinUrl = 'Must be a valid LinkedIn profile URL (e.g. https://linkedin.com/in/username).';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    // The server assigns ownership (reps always own what they create), validates the URL, and
    // schedules the first sequence task. Here we only send what the user typed.
    const ownerId = isIndividualRep ? currentRepId : (assignedToId || null);

    if (leadToEdit) {
      const updated = await updateLead(leadToEdit.id, {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        company: company.trim(),
        jobTitle: jobTitle.trim(),
        linkedinUrl: linkedinUrl.trim(),
        eventId: eventId || null,
      });
      if (!updated) return;

      // Reassigning and re-enrolling are workflow actions (they move open tasks and write the activity log).
      if (isAdmin && ownerId && ownerId !== leadToEdit.assignedToId) {
        await bulkAssign([leadToEdit.id], ownerId);
      }
      if ((sequenceId || null) !== (leadToEdit.sequenceId || null)) {
        const enrolled = await assignSequenceToLead(leadToEdit.id, sequenceId || null);
        if (!enrolled) return;
      }
    } else {
      const created = await createLead({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        company: company.trim(),
        jobTitle: jobTitle.trim(),
        linkedinUrl: linkedinUrl.trim(),
        sequenceId: sequenceId || null,
        eventId: eventId || null,
        ...(isAdmin && ownerId ? { assignedToId: ownerId } : {}),
      });
      if (!created) return;
    }

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#142b55]/40 backdrop-blur-xs font-sans">
      <div className="w-full max-w-lg bg-white shadow-2xl border-l border-[#dfe3eb] flex flex-col h-full animate-in slide-in-from-right duration-150">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#dfe3eb] bg-[#f5f8fa]">
          <div>
            <h3 className="text-base font-bold text-[#2d3e50]">
              {leadToEdit ? 'Edit Prospect Record' : 'Capture LinkedIn Lead'}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-md text-[#7c98b6] hover:text-[#2d3e50] hover:bg-[#eaf0f6]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tab Switcher if Creating */}
        {!leadToEdit && (
          <div className="flex border-b border-[#dfe3eb] text-xs px-6 bg-white">
            <button
              onClick={() => setActiveTab('manual')}
              className={`py-2.5 px-3 font-bold border-b-2 transition-colors ${
                activeTab === 'manual'
                  ? 'border-[#ff7a59] text-[#ff7a59]'
                  : 'border-transparent text-[#516f90] hover:text-[#2d3e50]'
              }`}
            >
              Manual Prospect Entry
            </button>
            {/* <button
              onClick={() => setActiveTab('extension')}
              className={`py-2.5 px-3 font-bold border-b-2 flex items-center gap-1.5 transition-colors ${
                activeTab === 'extension'
                  ? 'border-[#ff7a59] text-[#ff7a59]'
                  : 'border-transparent text-[#516f90] hover:text-[#2d3e50]'
              }`}
            >
              <Globe className="h-3.5 w-3.5" />
              <span>Browser Extension Capture</span>
            </button> */}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
          {activeTab === 'extension' && !leadToEdit ? (
            <div className="space-y-4">
              <div className="rounded-lg border border-[#0091ae]/30 bg-[#e7f7fa] p-4 text-[#007a8c]">
                <div className="flex items-center gap-2 font-bold text-xs mb-1">
                  <Linkedin className="h-4 w-4 text-[#0091ae]" />
                  <span>LeadFlow LinkedIn Extension Capture</span>
                </div>
                <p className="text-[11px] leading-relaxed">
                  Browse any LinkedIn profile and click <strong>&quot;+ Add Lead to LeadFlow&quot;</strong> in your extension popup or the floating button to capture instantly.
                </p>
              </div>

              <div className="rounded-lg border border-[#dfe3eb] p-4 space-y-3 bg-[#f5f8fa]">
                <h4 className="font-bold text-[#2d3e50]">
                  Simulate Extension Capture
                </h4>
                <p className="text-[#516f90] text-[11px]">
                  Click below to pre-fill verified prospect details matching extension output:
                </p>
                <Button
                  type="button"
                  onClick={() => {
                    setFirstName('Dmitri');
                    setLastName('Volkov');
                    setCompany('Krypton Cyber Defense');
                    setJobTitle('Chief Information Security Officer');
                    setLinkedinUrl('https://linkedin.com/in/dmitri-volkov-ciso');
                    setActiveTab('manual');
                  }}
                  className="w-full bg-[#142b55] hover:bg-[#1f3b73] text-white font-bold text-xs flex items-center justify-center gap-2"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#ff7a59]" />
                  <span>Pre-fill Sample Profile from Extension</span>
                </Button>
              </div>
            </div>
          ) : (
            <form id="lead-form" onSubmit={handleSubmit} className="space-y-4">
              {/* Decision 1 Duplicate Alert */}
              {duplicateWarning && (
                <div className="rounded-lg border border-[#f5a623] bg-[#fef4e8] p-3 text-[#a7750b] flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 text-[#d49a19] mt-0.5" />
                  <div className="text-[11px] leading-snug">
                    <p className="font-bold">Decision 1: Duplicate Match Found</p>
                    <p>{duplicateWarning}</p>
                  </div>
                </div>
              )}

              {/* Names row */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-[#33475b]">
                    First Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="Elena"
                    className="w-full rounded-md border border-[#cbd8eb] px-3 py-1.5 text-xs bg-white text-[#33475b] focus:outline-none focus:border-[#ff7a59]"
                  />
                  {errors.firstName && <p className="text-[10px] text-rose-500">{errors.firstName}</p>}
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-[#33475b]">
                    Last Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Rostova"
                    className="w-full rounded-md border border-[#cbd8eb] px-3 py-1.5 text-xs bg-white text-[#33475b] focus:outline-none focus:border-[#ff7a59]"
                  />
                  {errors.lastName && <p className="text-[10px] text-rose-500">{errors.lastName}</p>}
                </div>
              </div>

              {/* Company & Title */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-[#33475b]">
                    Company <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="CloudScale AI"
                    className="w-full rounded-md border border-[#cbd8eb] px-3 py-1.5 text-xs bg-white text-[#33475b] focus:outline-none focus:border-[#ff7a59]"
                  />
                  {errors.company && <p className="text-[10px] text-rose-500">{errors.company}</p>}
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-[#33475b]">
                    Job Title <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    placeholder="VP Engineering"
                    className="w-full rounded-md border border-[#cbd8eb] px-3 py-1.5 text-xs bg-white text-[#33475b] focus:outline-none focus:border-[#ff7a59]"
                  />
                  {errors.jobTitle && <p className="text-[10px] text-rose-500">{errors.jobTitle}</p>}
                </div>
              </div>

              {/* LinkedIn URL */}
              <div className="space-y-1">
                <label className="font-bold text-[#33475b]">
                  LinkedIn Profile URL <span className="text-rose-500">*</span>
                </label>
                <input
                  type="url"
                  required
                  value={linkedinUrl}
                  onChange={(e) => {
                    setLinkedinUrl(e.target.value);
                    checkDuplicates(e.target.value);
                  }}
                  placeholder="https://linkedin.com/in/elena-rostova"
                  className="w-full rounded-md border border-[#cbd8eb] px-3 py-1.5 text-xs bg-white text-[#33475b] focus:outline-none focus:border-[#ff7a59]"
                />
                {errors.linkedinUrl && <p className="text-[10px] text-rose-500">{errors.linkedinUrl}</p>}
              </div>

              {/* Event Tag / Source */}
              <div className="space-y-1">
                <label className="font-bold text-[#33475b] flex items-center justify-between">
                  <span>Event</span>
                  <span className="text-[10px] text-[#7c98b6] font-normal">Optional</span>
                </label>
                <EventPicker
                  events={events}
                  mode="select"
                  value={eventId}
                  onChange={(nextEventId) => {
                    setEventId(nextEventId);
                    if (!leadToEdit && nextEventId && !sequenceId) {
                      const ev = events.find((item) => item.id === nextEventId);
                      if (ev?.defaultSequenceId) {
                        setSequenceId(ev.defaultSequenceId);
                      }
                    }
                  }}
                  onCreateNew={canAccessEvents ? () => setIsCreateEventOpen(true) : undefined}
                  buttonClassName="w-full py-1.5"
                />
              </div>

              {/* Outreach Sequence Selector */}
              <div className="space-y-1">
                <label className="font-bold text-[#33475b] flex items-center justify-between">
                  <span>Outreach Sequence</span>
                  <span className="text-[10px] text-[#7c98b6] font-normal">Optional</span>
                </label>
                <select
                  value={sequenceId}
                  onChange={(e) => setSequenceId(e.target.value)}
                  className="w-full rounded-md border border-[#cbd8eb] px-3 py-1.5 text-xs bg-white text-[#33475b] focus:outline-none focus:border-[#ff7a59]"
                >
                  <option value="">Unassigned (Assign later)</option>
                  {availableSequences.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.steps.length} steps) {s.approvalStatus === 'approved' ? '✓ Approved' : ''} {s.targetRole ? `[${s.targetRole.toUpperCase()}]` : ''}
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-slate-500">
                  Enrolling the lead immediately creates Step 1 outreach tasks in today&apos;s queue.
                </p>
              </div>

              {/* Representative Assignment */}
              <div className="space-y-1">
                <label className="font-bold text-[#33475b] flex items-center justify-between">
                  <span>Assigned Representative ({user?.role === 'ae' ? 'AE' : 'SDR'})</span>
                  {isIndividualRep && (
                    <span className="text-[10px] text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded font-bold border border-emerald-200">
                      Auto-assigned to You
                    </span>
                  )}
                </label>
                {isIndividualRep ? (
                  <div className="w-full rounded-md border border-[#cbd8eb] px-3 py-1.5 text-xs bg-[#f5f8fa] text-[#33475b] font-medium flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{currentRepName}</span>
                      <span className="text-[10px] text-slate-400">({currentRepEmail})</span>
                    </div>
                    <span className={`text-[10px] px-1.5 py-0.2 rounded font-bold uppercase ${
                      user?.role === 'ae' ? 'bg-[#f5f3ff] text-[#7c3aed]' : 'bg-[#e5f5f8] text-[#0091ae]'
                    }`}>
                      {user?.role === 'ae' ? 'AE' : 'SDR'}
                    </span>
                  </div>
                ) : (
                  <select
                    value={assignedToId}
                    onChange={(e) => setAssignedToId(e.target.value)}
                    className="w-full rounded-md border border-[#cbd8eb] px-3 py-1.5 text-xs bg-white text-[#33475b] focus:outline-none focus:border-[#ff7a59]"
                  >
                    <option value="">Unassigned (Round Robin / Pool)</option>
                    {leadToEdit?.assignedToId && !sdrTeam.some((m) => m.id === leadToEdit.assignedToId) && (
                      <option value={leadToEdit.assignedToId}>
                        {leadToEdit.assignedToName || leadToEdit.assignedToEmail || 'Assigned Representative'}
                      </option>
                    )}
                    {sdrTeam.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.role || 'Representative'})
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </form>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-[#dfe3eb] bg-[#f5f8fa]">
          <Button variant="outline" size="sm" onClick={onClose} className="text-xs">
            Cancel
          </Button>
          {activeTab === 'manual' && (
            <Button
              type="submit"
              form="lead-form"
              size="sm"
              className="bg-[#ff7a59] hover:bg-[#e06646] text-white font-bold text-xs shadow-xs"
            >
              {leadToEdit ? 'Save Changes' : 'Capture & Validate Lead'}
            </Button>
          )}
        </div>
      </div>

      <EventFormModal
        isOpen={isCreateEventOpen}
        onClose={() => setIsCreateEventOpen(false)}
        onSaved={(ev: CrmEvent) => {
          setEventId(ev.id);
          if (!leadToEdit && ev.defaultSequenceId && !sequenceId) {
            setSequenceId(ev.defaultSequenceId);
          }
        }}
      />
    </div>
  );
}
