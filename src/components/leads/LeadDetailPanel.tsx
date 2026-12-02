'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { X, ExternalLink } from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { LeadDetailView } from '@/components/leads/LeadDetailView';

interface LeadDetailPanelProps {
  leadId: string | null;
  onClose: () => void;
}

/** Right-side docked panel (split view, no overlay) showing the full lead detail view (same content as the lead details page). */
export function LeadDetailPanel({ leadId, onClose }: LeadDetailPanelProps) {
  useEffect(() => {
    if (!leadId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [leadId, onClose]);

  if (!leadId) return null;

  return (
    <>
      {/* In-flow spacer so the table shrinks and makes room for the fixed panel (large screens only) */}
      <div className="hidden lg:block shrink-0 lg:w-[calc(min(36vw,560px)-2rem)]" aria-hidden />
      <aside className="fixed z-40 inset-0 lg:inset-auto lg:right-0 lg:top-14 lg:bottom-0 lg:w-[min(36vw,560px)] bg-[#f5f8fa] lg:border-l border-[#dfe3eb] lg:shadow-[-4px_0_16px_rgba(45,62,80,0.06)] flex flex-col overflow-hidden font-sans animate-in fade-in duration-150">
      <div className="contents">
        <div className="flex items-center justify-between px-5 py-3 border-b border-[#dfe3eb] bg-white">
          <h3 className="text-sm font-bold text-[#2d3e50]">Lead Details</h3>
          <div className="flex items-center gap-3">
            <Link
              href={ROUTES.LEAD_DETAIL(leadId)}
              className="flex items-center gap-1 text-xs font-semibold text-[#0091ae] hover:underline"
            >
              <span>Open full page</span>
              <ExternalLink className="h-3 w-3" />
            </Link>
            <button
              onClick={onClose}
              className="p-1 rounded text-[#7c98b6] hover:text-[#2d3e50] hover:bg-[#eaf0f6]"
              title="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-5">
          <LeadDetailView id={leadId} embedded onClose={onClose} />
        </div>
      </div>
      </aside>
    </>
  );
}
