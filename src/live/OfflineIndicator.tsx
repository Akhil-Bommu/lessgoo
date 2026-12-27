import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from './useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 left-4 right-4 z-50 mx-auto flex max-w-sm items-center justify-center gap-2 rounded-xl border-[2.5px] border-[#111111] bg-[#FFC83D] px-3.5 py-2 text-xs font-extrabold text-[#111111] neo-shadow-sm lg:bottom-5 lg:right-auto"
    >
      <WifiOff className="h-4 w-4 shrink-0" />
      <span>Offline — Reconnect to sync rides &amp; chat.</span>
    </div>
  );
};
