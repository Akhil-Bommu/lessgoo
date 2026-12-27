import React, { useCallback, useEffect, useState } from 'react';
import { ArrowRight, MessageSquare, Wallet } from 'lucide-react';
import { apiFetch, ApiError } from './api';
import type { MyTripsResponse } from './types';
import { Badge, Button, Card, Chip, EmptyState, ErrorState, formatRupees, SkeletonCard } from './ui';

export default function MyTripsView({
  onOpenTrip,
  onOpenChat,
  onOpenSplit,
}: {
  onOpenTrip: (tripId: string) => void;
  onOpenChat: (tripId: string) => void;
  onOpenSplit: (tripId: string) => void;
}) {
  const [tab, setTab] = useState<'hosting' | 'joined' | 'pending'>('hosting');
  const [data, setData] = useState<MyTripsResponse>({ hosting: [], joined: [], pending: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<MyTripsResponse>('/me/trips');
      setData(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load your trips.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const list = tab === 'hosting' ? data.hosting : data.joined;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#111111] sm:text-3xl">My Trips</h1>
          <p className="text-sm text-[#4A4842]">Manage rides you host, joined rides, and pending requests.</p>
        </div>
        <Button variant="secondary" size="sm" onClick={load}>Refresh</Button>
      </div>

      <div className="flex flex-wrap gap-2">
        <Chip label={`Hosting (${data.hosting.length})`} selected={tab === 'hosting'} accentColor="#FFC83D" onClick={() => setTab('hosting')} />
        <Chip label={`Joined (${data.joined.length})`} selected={tab === 'joined'} accentColor="#C9E265" onClick={() => setTab('joined')} />
        <Chip label={`Pending (${data.pending.length})`} selected={tab === 'pending'} accentColor="#ECE7FF" onClick={() => setTab('pending')} />
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : tab === 'pending' ? (
        data.pending.length === 0 ? (
          <EmptyState title="No pending requests" message="Find an open ride on Home to request a seat." />
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {data.pending.map((p) => (
              <Card key={p.requestId} onClick={() => onOpenTrip(p.tripId)}>
                <div className="flex items-center justify-between gap-2">
                  <Badge status="PENDING" />
                  <span className="font-mono text-xs font-bold text-[#4A4842]">{p.trip.departureIst}</span>
                </div>
                <div className="mt-2.5 flex items-center gap-2 font-display text-lg font-extrabold text-[#111111]">
                  <span>{p.trip.fromLocation.shortName}</span>
                  <ArrowRight className="h-4 w-4" />
                  <span>{p.trip.toLocation.shortName}</span>
                </div>
                <p className="mt-1 text-xs text-[#4A4842]">{p.luggageCount} bag(s) · Tap to remind or withdraw</p>
              </Card>
            ))}
          </div>
        )
      ) : list.length === 0 ? (
        <EmptyState
          title={tab === 'hosting' ? 'No rides posted yet' : 'No joined rides yet'}
          message="Your active and past rides appear here."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {list.map((trip) => (
            <Card key={trip.id} color={trip.needsReconfirm ? '#FFF2C6' : '#FFFFFF'}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  <Badge status={trip.status} />
                  {trip.genderRule === 'FEMALE_ONLY' && <Badge status="FEMALE_ONLY" />}
                </div>
                <span className="font-mono text-xs font-bold text-[#111111]">{trip.departureIst}</span>
              </div>

              <button
                type="button"
                onClick={() => onOpenTrip(trip.id)}
                className="mt-2.5 flex w-full items-center gap-2 text-left font-display text-xl font-extrabold text-[#111111] hover:underline"
              >
                <span>{trip.fromLocation.shortName}</span>
                <ArrowRight className="h-4 w-4 shrink-0" />
                <span>{trip.toLocation.shortName}</span>
              </button>

              <p className="mt-1 text-xs text-[#4A4842]">
                {trip.availableSeats}/{trip.totalSeats} seats left · Total {formatRupees(trip.totalFarePaise)}
              </p>

              {trip.needsReconfirm && (
                <div className="mt-2 rounded-xl border-2 border-[#111111] bg-[#FFC83D] px-3 py-1.5 text-xs font-bold text-[#111111]">
                  Details changed — tap route to confirm or leave.
                </div>
              )}

              <div className="mt-3.5 grid grid-cols-2 gap-2">
                <Button size="sm" variant="purple" onClick={() => onOpenChat(trip.id)}>
                  <MessageSquare className="h-3.5 w-3.5" /> Chat
                </Button>
                <Button size="sm" variant="green" onClick={() => onOpenSplit(trip.id)}>
                  <Wallet className="h-3.5 w-3.5" /> Split
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
