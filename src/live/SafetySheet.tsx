import React, { useState } from 'react';
import { PhoneCall, ShieldAlert } from 'lucide-react';
import { apiFetch, ApiError } from './api';
import type { ReportReason } from './types';
import { BottomSheet, Button, Chip, useToast } from './ui';

const REASONS: { id: ReportReason; label: string }[] = [
  { id: 'NO_SHOW', label: 'No-show' },
  { id: 'LATE', label: 'Very late' },
  { id: 'PAYMENT_REFUSAL', label: 'Refused to pay' },
  { id: 'ABUSE', label: 'Abuse' },
  { id: 'SHARED_ACCOUNT', label: 'Shared account' },
  { id: 'OTHER', label: 'Other' },
];

export default function SafetySheet({
  open,
  onClose,
  targetUserId,
  targetUserName,
  tripId = null,
  onBlocked,
}: {
  open: boolean;
  onClose: () => void;
  targetUserId: string;
  targetUserName: string;
  tripId?: string | null;
  onBlocked?: () => void;
}) {
  const { showToast } = useToast();
  const [reason, setReason] = useState<ReportReason>('NO_SHOW');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleReport = async () => {
    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string }>('/safety/report', {
        method: 'POST',
        body: { targetUserId, tripId, reason, details },
      });
      showToast(res.message, 'success');
      setDetails('');
      onClose();
    } catch (err) {
      if (err instanceof ApiError) showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBlock = async () => {
    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string }>('/safety/blocks', {
        method: 'POST',
        body: { targetUserId },
      });
      showToast(res.message, 'success');
      onBlocked?.();
      onClose();
    } catch (err) {
      if (err instanceof ApiError) showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BottomSheet open={open} onClose={onClose} title={`Safety: ${targetUserName}`}>
      <div className="space-y-4">
        <div>
          <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#111111]">
            <ShieldAlert className="h-4 w-4" />
            <span>Reason for report</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {REASONS.map((r) => (
              <Chip key={r.id} label={r.label} selected={reason === r.id} onClick={() => setReason(r.id)} />
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-bold text-[#111111]">Details (optional)</label>
          <textarea
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            rows={3}
            placeholder="Briefly describe what happened..."
            className="w-full rounded-xl border-[2.5px] border-[#111111] bg-white p-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#6C4CF1]"
          />
        </div>

        <Button fullWidth onClick={handleReport} loading={submitting}>
          Submit Report to Admin
        </Button>
        <Button fullWidth variant="secondary" onClick={handleBlock} loading={submitting}>
          Block {targetUserName}
        </Button>
        <a
          href="tel:112"
          className="neo-press flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-[2.5px] border-[#111111] bg-[#FF4D7D] text-sm font-bold text-[#111111] neo-shadow-sm"
        >
          <PhoneCall className="h-4 w-4" />
          Emergency? Call 112
        </a>
      </div>
    </BottomSheet>
  );
}
