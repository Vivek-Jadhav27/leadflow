'use client';

import React, { use } from 'react';
import { LeadDetailView } from '@/components/leads/LeadDetailView';

export default function LeadDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <LeadDetailView id={id} />;
}
