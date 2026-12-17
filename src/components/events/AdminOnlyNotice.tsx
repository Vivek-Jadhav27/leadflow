'use client';

import React from 'react';
import Link from 'next/link';
import { Shield } from 'lucide-react';
import { ROUTES } from '@/constants/routes';

export function AdminOnlyNotice() {
  return (
    <div className="max-w-xl mx-auto my-12 p-8 bg-white border border-[#dfe3eb] rounded-xl text-center shadow-xs">
      <div className="h-12 w-12 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto mb-4">
        <Shield className="h-6 w-6" />
      </div>
      <h2 className="text-lg font-bold text-[#2d3e50] mb-2">Events Access Required</h2>
      <p className="text-xs text-[#516f90] mb-6 leading-relaxed">
        The Events tab requires Admin permission. Ask your Workspace Admin to enable Events Tab access for your account in Team Members.
      </p>
      <Link
        href={ROUTES.SDR_DASHBOARD}
        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md font-semibold text-xs text-white bg-[#ff7a59] hover:bg-[#e66343] transition-all shadow-xs"
      >
        Return to Dashboard
      </Link>
    </div>
  );
}
