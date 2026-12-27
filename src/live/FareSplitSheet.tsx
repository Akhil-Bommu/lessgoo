import React, { useCallback, useEffect, useState } from 'react';
import { Wallet } from 'lucide-react';
import { apiFetch, ApiError } from './api';
import type { FareShareItem } from './types';
import { Badge, BottomSheet, Button, Card, ErrorState, formatRupees, SkeletonCard, useToast } from './ui';

export default function FareSplitSheet({
  open,
  onClose,
  tripId,
}: {
  open: boolean;
  onClose: () => void;
  tripId: string | null;
}) {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [data, setData] = useState<{
    totalFarePaise: number;
    isInitiator: boolean;
    note: string;
    shares: FareShareItem[];
  } | null>(null);

  const load = useCallback(async () => {
    if (!tripId) return;
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<{
        totalFarePaise: number;
        isInitiator: boolean;
        note: string;
        shares: FareShareItem[];
      }>(`/trips/${tripId}/fare-split`);
      setData(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load fare split.');
    } finally {
      setLoading(false);
    }
  }, [tripId]);

  useEffect(() => {
    if (open && tripId) load();
  }, [open, tripId, load]);

  const togglePaid = async (share: FareShareItem) => {
    if (!tripId) return;
    try {
      await apiFetch(`/trips/${tripId}/fare-split/${share.id}`, {
        method: 'POST',
        body: { isPaid: !share.isPaid },
      });
      showToast(share.isPaid ? 'Marked unpaid.' : 'Marked paid!', 'success');
      load();
    } catch (err) {
      if (err instanceof ApiError) showToast(err.message, 'error');
    }
  };

  return (
    <BottomSheet open={open} onClose={onClose} title="Fare split">
      {loading ? (
        <div className="space-y-3">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : data ? (
        <div className="space-y-4">
          <Card color="#C9E265">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wide text-[#111111]">
                Total trip fare
              </span>
              <Wallet className="h-5 w-5 text-[#111111]" />
            </div>
            <div className="mt-1 font-display text-4xl font-extrabold tabular-nums text-[#111111]">
              {formatRupees(data.totalFarePaise)}
            </div>
            <p className="mt-2 text-xs text-[#111111]">
              {data.note} Leftover paise always go to the initiator so shares add up exactly.
            </p>
          </Card>

          <div className="space-y-2.5">
            {data.shares.map((s) => (
              <Card key={s.id} color="#FFFFFF" className="p-3.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="truncate font-display text-sm font-extrabold text-[#111111]">
                      {s.userName} {s.role === 'INITIATOR' ? '(Host)' : ''}
                    </div>
                    <div className="font-display text-2xl font-extrabold tabular-nums text-[#111111]">
                      {formatRupees(s.amountPaise)}
                    </div>
                  </div>
                  <Badge status={s.isPaid ? 'PAID' : 'UNPAID'} />
                </div>
                {data.isInitiator && (
                  <div className="mt-3">
                    <Button
                      size="sm"
                      fullWidth
                      variant={s.isPaid ? 'secondary' : 'green'}
                      onClick={() => togglePaid(s)}
                    >
                      {s.isPaid ? 'Mark unpaid' : 'Mark paid'}
                    </Button>
                  </div>
                )}
              </Card>
            ))}
          </div>
        </div>
      ) : null}
    </BottomSheet>
  );
}
