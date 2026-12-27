import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Edit3,
  Luggage,
  MessageSquare,
  Phone,
  ShieldAlert,
  Users,
  Wallet,
} from 'lucide-react';
import { apiFetch, ApiError } from './api';
import RideTools from './RideTools';
import type { JoinRequestItem, Trip, TripMember, User } from './types';
import { Badge, BottomSheet, Button, Card, ErrorState, formatRupees, Input, SkeletonCard, useToast } from './ui';

export default function TripDetailSheet({
  open,
  onClose,
  tripId,
  currentUser,
  onOpenChat,
  onOpenSplit,
  onOpenSafety,
  onMutated,
}: {
  open: boolean;
  onClose: () => void;
  tripId: string | null;
  currentUser: User;
  onOpenChat: (tripId: string) => void;
  onOpenSplit: (tripId: string) => void;
  onOpenSafety: (targetUserId: string, targetName: string, tripId: string) => void;
  onMutated: () => void;
}) {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [trip, setTrip] = useState<Trip | null>(null);
  const [members, setMembers] = useState<TripMember[]>([]);
  const [requests, setRequests] = useState<JoinRequestItem[]>([]);

  const [luggageCount, setLuggageCount] = useState('1');
  const [actionBusy, setActionBusy] = useState(false);
  const [acceptBurst, setAcceptBurst] = useState(false);

  // Cancel / Edit sub-views
  const [showCancel, setShowCancel] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelConfirm, setCancelConfirm] = useState(false);

  const [showEdit, setShowEdit] = useState(false);
  const [editFare, setEditFare] = useState('');

  const load = useCallback(async () => {
    if (!tripId) return;
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<{ trip: Trip; members: TripMember[]; requests: JoinRequestItem[] }>(
        `/trips/${tripId}`
      );
      setTrip(res.trip);
      setMembers(res.members);
      setRequests(res.requests);
      setEditFare(String(Math.round(res.trip.totalFarePaise / 100)));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load trip.');
    } finally {
      setLoading(false);
    }
  }, [tripId]);

  useEffect(() => {
    if (open && tripId) {
      setShowCancel(false);
      setShowEdit(false);
      setCancelReason('');
      setCancelConfirm(false);
      load();
    }
  }, [open, tripId, load]);

  const handleRequestSeat = async () => {
    if (!trip) return;
    setActionBusy(true);
    try {
      await apiFetch(`/trips/${trip.id}/requests`, {
        method: 'POST',
        body: { luggageCount: Number(luggageCount) },
      });
      showToast('Seat request sent to host!', 'success');
      load();
      onMutated();
    } catch (err) {
      if (err instanceof ApiError) showToast(err.message, 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleAccept = async (reqId: string) => {
    setActionBusy(true);
    try {
      await apiFetch(`/requests/${reqId}/accept`, { method: 'POST' });
      setAcceptBurst(true);
      setTimeout(() => setAcceptBurst(false), 1200);
      showToast('Accepted! Seat locked & fare shares updated.', 'success');
      load();
      onMutated();
    } catch (err) {
      if (err instanceof ApiError) showToast(err.message, 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleDecline = async (reqId: string) => {
    setActionBusy(true);
    try {
      await apiFetch(`/requests/${reqId}/decline`, { method: 'POST' });
      showToast('Request declined.', 'info');
      load();
      onMutated();
    } catch (err) {
      if (err instanceof ApiError) showToast(err.message, 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleWithdraw = async (reqId: string) => {
    setActionBusy(true);
    try {
      await apiFetch(`/requests/${reqId}/withdraw`, { method: 'POST' });
      showToast('Request withdrawn.', 'info');
      load();
      onMutated();
    } catch (err) {
      if (err instanceof ApiError) showToast(err.message, 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleRemind = async (reqId: string) => {
    try {
      const res = await apiFetch<{ message: string }>(`/requests/${reqId}/remind`, { method: 'POST' });
      showToast(res.message, 'success');
    } catch (err) {
      if (err instanceof ApiError) showToast(err.message, 'error');
    }
  };

  const handleLeave = async () => {
    if (!trip) return;
    setActionBusy(true);
    try {
      await apiFetch(`/trips/${trip.id}/leave`, { method: 'POST' });
      showToast('You left the trip. Seat reopened & fare split updated.', 'info');
      load();
      onMutated();
    } catch (err) {
      if (err instanceof ApiError) showToast(err.message, 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleCancel = async () => {
    if (!trip) return;
    setActionBusy(true);
    try {
      const res = await apiFetch<{ isLate: boolean }>(`/trips/${trip.id}/cancel`, {
        method: 'POST',
        body: { reason: cancelReason, confirmed: cancelConfirm },
      });
      showToast(
        res.isLate ? 'Trip cancelled (logged as LATE cancel <2h).' : 'Trip cancelled.',
        res.isLate ? 'info' : 'success'
      );
      setShowCancel(false);
      load();
      onMutated();
    } catch (err) {
      if (err instanceof ApiError) showToast(err.message, 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!trip) return;
    setActionBusy(true);
    try {
      await apiFetch(`/trips/${trip.id}/edit`, {
        method: 'PATCH',
        body: { totalFarePaise: Math.round(Number(editFare) * 100) },
      });
      showToast('Trip updated! Joined members asked to reconfirm.', 'success');
      setShowEdit(false);
      load();
      onMutated();
    } catch (err) {
      if (err instanceof ApiError) showToast(err.message, 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleReconfirm = async () => {
    if (!trip) return;
    try {
      const res = await apiFetch<{ message: string }>(`/trips/${trip.id}/reconfirm`, { method: 'POST' });
      showToast(res.message, 'success');
      load();
      onMutated();
    } catch (err) {
      if (err instanceof ApiError) showToast(err.message, 'error');
    }
  };

  const joinersCount = members.filter((m) => m.role === 'JOINER').length;
  const hoursUntil = trip ? (new Date(trip.departureAt).getTime() - Date.now()) / 3600000 : 99;
  const isLateWindow = hoursUntil < 2;

  return (
    <BottomSheet open={open} onClose={onClose} title="Ride details">
      {loading ? (
        <div className="space-y-3">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : trip ? (
        <div className="space-y-4">
          {acceptBurst && (
            <div className="animate-bounce-logo flex items-center justify-center gap-2 rounded-2xl border-[2.5px] border-[#111111] bg-[#C9E265] p-3 text-sm font-extrabold text-[#111111] neo-shadow-sm">
              <CheckCircle2 className="h-5 w-5" />
              Seat locked! Chat &amp; fare split updated.
            </div>
          )}

          {/* Header card */}
          <Card color={trip.genderRule === 'FEMALE_ONLY' ? '#FFE4EC' : '#FFC83D'}>
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge status={trip.status} />
              {trip.genderRule === 'FEMALE_ONLY' && <Badge status="FEMALE_ONLY" />}
              <span className="ml-auto font-mono text-xs font-bold text-[#111111]">
                {trip.departureIst}
              </span>
            </div>

            <div className="mt-3 flex items-center gap-2 font-display text-2xl font-extrabold text-[#111111]">
              <span>{trip.fromLocation.shortName}</span>
              <ArrowRight className="h-5 w-5 shrink-0" />
              <span>{trip.toLocation.shortName}</span>
            </div>

            {trip.notes && <p className="mt-1.5 text-xs font-medium text-[#111111]">{trip.notes}</p>}

            <div className="mt-3 grid grid-cols-3 gap-2 border-t-2 border-[#111111]/20 pt-3 text-center">
              <div>
                <div className="text-[10px] font-bold uppercase text-[#111111]/70">Seats left</div>
                <div className="font-display text-xl font-extrabold tabular-nums text-[#111111]">
                  {trip.availableSeats}/{trip.totalSeats}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-[#111111]/70">Total fare</div>
                <div className="font-display text-xl font-extrabold tabular-nums text-[#111111]">
                  {formatRupees(trip.totalFarePaise)}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-[#111111]/70">Current share</div>
                <div className="font-display text-xl font-extrabold tabular-nums text-[#111111]">
                  {formatRupees(trip.currentSharePaise)}
                </div>
              </div>
            </div>
          </Card>

          {/* Reconfirm Banner */}
          {trip.needsReconfirm && (
            <Card color="#FFF2C6">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#111111]" />
                <div className="flex-1">
                  <div className="text-xs font-extrabold text-[#111111]">
                    Trip updated — confirm your seat
                  </div>
                  <p className="mt-0.5 text-xs text-[#4A4842]">
                    Fare or departure changed. Stay in or leave without penalty.
                  </p>
                  <div className="mt-2.5 flex gap-2">
                    <Button size="sm" variant="green" onClick={handleReconfirm}>Stay &amp; confirm</Button>
                    <Button size="sm" variant="danger" onClick={handleLeave}>Leave ride</Button>
                  </div>
                </div>
              </div>
            </Card>
          )}

          {/* Active Member Actions */}
          {trip.isMember && (
            <div className="grid grid-cols-2 gap-2.5">
              <Button variant="purple" onClick={() => onOpenChat(trip.id)}>
                <MessageSquare className="h-4 w-4" />
                Trip Chat
              </Button>
              <Button variant="green" onClick={() => onOpenSplit(trip.id)}>
                <Wallet className="h-4 w-4" />
                Fare Split
              </Button>
            </div>
          )}
                  {trip.isMember && (trip.status === 'OPEN' || trip.status === 'FULL') && (
            <RideTools trip={trip} members={members} myId={currentUser.id} />
          )}
          {/* Join Request Form (for non-members) */}
          {!trip.isMember && trip.status === 'OPEN' && trip.availableSeats > 0 && !trip.myPendingRequestId && (
            <Card color="#FFFFFF">
              <div className="flex items-center gap-2 font-display text-base font-extrabold text-[#111111]">
                <Luggage className="h-4 w-4" />
                <span>Request a seat</span>
              </div>
              <div className="mt-3 flex items-end gap-2">
                <div className="w-28">
                  <Input
                    label={`Bags (max ${trip.luggageLimit})`}
                    type="number"
                    min={0}
                    max={trip.luggageLimit}
                    value={luggageCount}
                    onChange={(e) => setLuggageCount(e.target.value)}
                  />
                </div>
                <Button className="flex-1" onClick={handleRequestSeat} loading={actionBusy}>
                  Send request
                </Button>
              </div>
            </Card>
          )}

          {/* Own pending request controls */}
          {trip.myPendingRequestId && (
            <Card color="#FFF2C6">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-extrabold text-[#111111]">Your request is PENDING</div>
                <Badge status="PENDING" />
              </div>
              <div className="mt-3 flex gap-2">
                <Button size="sm" variant="secondary" onClick={() => handleRemind(trip.myPendingRequestId!)}>
                  Remind host
                </Button>
                <Button size="sm" variant="danger" onClick={() => handleWithdraw(trip.myPendingRequestId!)}>
                  Withdraw
                </Button>
              </div>
            </Card>
          )}

          {/* Pending Requests (Initiator only) */}
          {trip.isInitiator && requests.length > 0 && (
            <div className="space-y-2">
              <h4 className="font-display text-sm font-extrabold text-[#111111]">
                Pending requests ({requests.length})
              </h4>
              {requests.map((r) => (
                <Card key={r.id} color="#FFFFFF" className="p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-extrabold text-[#111111]">{r.userName}</div>
                      <div className="font-mono text-[11px] text-[#4A4842]">
                        {r.rollNumber} · {r.luggageCount} bag(s)
                      </div>
                    </div>
                    <Badge status="PENDING" />
                  </div>
                  <div className="mt-3 flex gap-2">
                    <Button size="sm" variant="green" className="flex-1" loading={actionBusy} onClick={() => handleAccept(r.id)}>
                      Accept
                    </Button>
                    <Button size="sm" variant="danger" className="flex-1" loading={actionBusy} onClick={() => handleDecline(r.id)}>
                      Decline
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}

          {/* Members List */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 font-display text-sm font-extrabold text-[#111111]">
              <Users className="h-4 w-4" />
              <span>Members ({members.length})</span>
            </div>
            {members.map((m) => (
              <div
                key={m.userId}
                className="flex items-center justify-between gap-2 rounded-2xl border-2 border-[#111111] bg-white px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold text-[#111111]">
                    {m.fullName}{' '}
                    <span className="font-mono text-[11px] text-[#4A4842]">
                      ({m.role === 'INITIATOR' ? 'Host' : 'Joiner'})
                    </span>
                  </div>
                  {m.phone ? (
                    <div className="mt-0.5 inline-flex items-center gap-1 font-mono text-[11px] text-[#4A4842]">
                      <Phone className="h-3 w-3" /> {m.phone}
                    </div>
                  ) : (
                    <div className="mt-0.5 text-[11px] text-[#4A4842]">
                      Phone hidden until accepted
                    </div>
                  )}
                </div>
                {m.userId !== currentUser.id && (
                  <button
                    type="button"
                    aria-label={`Report or block ${m.fullName}`}
                    onClick={() => onOpenSafety(m.userId, m.fullName, trip.id)}
                    className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border-2 border-[#111111] bg-[#FAF7F0] text-[#111111]"
                  >
                    <ShieldAlert className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>

          {/* Initiator Edit / Cancel OR Joiner Leave */}
          {(trip.status === 'OPEN' || trip.status === 'FULL') && trip.isMember && (
            <div className="space-y-3 border-t-2 border-[#111111]/15 pt-3">
              {trip.isInitiator ? (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <Button variant="secondary" size="sm" onClick={() => { setShowEdit(!showEdit); setShowCancel(false); }}>
                      <Edit3 className="h-4 w-4" /> Edit fare
                    </Button>
                    <Button variant="danger" size="sm" onClick={() => { setShowCancel(!showCancel); setShowEdit(false); }}>
                      Cancel trip
                    </Button>
                  </div>

                  {showEdit && (
                    <Card color="#ECE7FF" className="space-y-3 p-3.5">
                      <Input label="Updated total fare (₹)" type="number" min={0} value={editFare} onChange={(e) => setEditFare(e.target.value)} />
                      <p className="text-[11px] text-[#4A4842]">Changing fare forces joined members to reconfirm.</p>
                      <Button size="sm" fullWidth loading={actionBusy} onClick={handleSaveEdit}>
                        Save &amp; request reconfirm
                      </Button>
                    </Card>
                  )}

                  {showCancel && (
                    <Card color="#FFF1F4" className="space-y-3 p-3.5">
                      {isLateWindow && (
                        <div className="flex items-center gap-1.5 text-xs font-bold text-[#C81E4B]">
                          <AlertTriangle className="h-4 w-4 shrink-0" />
                          <span>Less than 2h left — this will be flagged LATE in admin logs.</span>
                        </div>
                      )}
                      {joinersCount > 0 && (
                        <>
                          <Input
                            label="Reason (required because members joined)"
                            value={cancelReason}
                            onChange={(e) => setCancelReason(e.target.value)}
                            placeholder="e.g. Flight rescheduled"
                          />
                          <label className="flex min-h-[36px] cursor-pointer items-center gap-2 text-xs font-bold text-[#111111]">
                            <input
                              type="checkbox"
                              checked={cancelConfirm}
                              onChange={(e) => setCancelConfirm(e.target.checked)}
                              className="h-4 w-4 accent-[#111111]"
                            />
                            I confirm cancelling this trip for all {joinersCount} joiner(s).
                          </label>
                        </>
                      )}
                      <Button size="sm" variant="danger" fullWidth loading={actionBusy} onClick={handleCancel}>
                        Confirm cancellation
                      </Button>
                    </Card>
                  )}
                </>
              ) : (
                <Button variant="danger" size="sm" fullWidth loading={actionBusy} onClick={handleLeave}>
                  Leave this ride (reopens seat &amp; recalculates split)
                </Button>
              )}
            </div>
          )}

          {/* Non-member report host */}
          {!trip.isInitiator && !trip.isMember && (
            <Button
              variant="ghost"
              size="sm"
              fullWidth
              onClick={() => onOpenSafety(trip.creatorId, trip.creatorName, trip.id)}
            >
              <ShieldAlert className="h-4 w-4" />
              Report or block {trip.creatorName}
            </Button>
          )}
        </div>
      ) : null}
    </BottomSheet>
  );
}
