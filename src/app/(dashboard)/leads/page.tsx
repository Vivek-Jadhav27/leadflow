'use client';

import React, { Suspense } from 'react';
import { LeadsWorkspace } from '@/components/leads/LeadsWorkspace';

export default function LeadsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-[#7c98b6]">Loading leads...</div>}>
      <LeadsWorkspace />
    </Suspense>
  );
}
