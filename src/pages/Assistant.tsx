import React from 'react';

import SwasthyaSewaChatPanel from '@/components/SwasthyaSewaChatPanel';

export default function Assistant() {
  return (
    <div className="h-full bg-slate-50 p-3 sm:p-4">
      <SwasthyaSewaChatPanel className="mx-auto h-full max-w-3xl overflow-hidden rounded-xl border border-slate-200" />
    </div>
  );
}
