import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Lock, PhoneCall, Send, ShieldAlert } from 'lucide-react';
import { apiFetch, ApiError } from './api';
import type { ChatMessage, MyTripsResponse, Trip, User } from './types';
import { Badge, Button, Card, EmptyState, formatTimeOnlyIST, useToast } from './ui';

export default function ChatView({
  currentUser,
  initialTripId,
  onOpenSafety,
}: {
  currentUser: User;
  initialTripId?: string | null;
  onOpenSafety: (targetUserId: string, targetName: string, tripId: string) => void;
}) {
  const { showToast } = useToast();
  const [rooms, setRooms] = useState<Trip[]>([]);
  const [selectedTripId, setSelectedTripId] = useState<string | null>(initialTripId || null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [readOnly, setReadOnly] = useState(false);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);

  const loadRooms = useCallback(async () => {
    try {
      const res = await apiFetch<MyTripsResponse>('/me/trips');
      const combined = [...res.hosting, ...res.joined];
      const unique = Array.from(new Map(combined.map((t) => [t.id, t])).values());
      setRooms(unique);
      if (!selectedTripId && unique.length > 0) {
        setSelectedTripId(initialTripId || unique[0].id);
      }
    } catch {
      // ignore
    }
  }, [initialTripId, selectedTripId]);

  const loadMessages = useCallback(async () => {
    if (!selectedTripId) return;
    try {
      const res = await apiFetch<{ readOnly: boolean; results: ChatMessage[] }>(
        `/trips/${selectedTripId}/messages`
      );
      setMessages(res.results);
      setReadOnly(res.readOnly);
    } catch (err) {
      if (err instanceof ApiError) showToast(err.message, 'error');
    }
  }, [selectedTripId, showToast]);

  useEffect(() => {
    loadRooms();
  }, [loadRooms]);

  useEffect(() => {
    if (initialTripId) setSelectedTripId(initialTripId);
  }, [initialTripId]);

  // Focus-aware 4-second polling (pauses when browser tab is hidden)
  useEffect(() => {
    if (!selectedTripId) return;
    loadMessages();
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadMessages();
      }
    }, 4000);
    return () => clearInterval(timer);
  }, [selectedTripId, loadMessages]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTripId || !text.trim()) return;
    setSending(true);
    const clientId = `web-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    try {
      await apiFetch(`/trips/${selectedTripId}/messages`, {
        method: 'POST',
        body: { text: text.trim(), clientId },
      });
      setText('');
      await loadMessages();
    } catch (err) {
      if (err instanceof ApiError) showToast(err.message, 'error');
    } finally {
      setSending(false);
    }
  };

  const activeRoom = rooms.find((r) => r.id === selectedTripId);

  if (rooms.length === 0) {
    return (
      <EmptyState
        title="No trip chats yet"
        message="Join or post a ride to unlock member-only group chat."
      />
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[290px_1fr]">
      {/* Chat rooms list */}
      <div className="space-y-2">
        <h2 className="font-display text-xl font-extrabold text-[#111111]">Trip Chats</h2>
        <div className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
          {rooms.map((r) => {
            const active = r.id === selectedTripId;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => setSelectedTripId(r.id)}
                className={`neo-press min-w-[220px] shrink-0 rounded-2xl border-[2.5px] border-[#111111] p-3 text-left lg:min-w-0 ${
                  active ? 'bg-[#FFC83D] neo-shadow-sm' : 'bg-white'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge status={r.status} />
                  <span className="font-mono text-[10px] font-bold text-[#4A4842]">{r.departureDateIst}</span>
                </div>
                <div className="mt-1.5 flex items-center gap-1.5 font-display text-sm font-extrabold text-[#111111]">
                  <span className="truncate">{r.fromLocation.shortName}</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{r.toLocation.shortName}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Thread panel */}
      <Card color="#FFFFFF" className="flex h-[68vh] min-h-[460px] flex-col overflow-hidden p-0">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-[2.5px] border-[#111111] bg-[#FAF7F0] px-4 py-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 font-display text-base font-extrabold text-[#111111]">
              <span>{activeRoom?.fromLocation.shortName}</span>
              <ArrowRight className="h-4 w-4" />
              <span>{activeRoom?.toLocation.shortName}</span>
            </div>
            <div className="text-[11px] font-bold text-[#4A4842]">Member-only chat · polls every 4s</div>
          </div>
          <div className="flex items-center gap-2">
            {readOnly && <Badge status="READ_ONLY" />}
            {activeRoom && activeRoom.creatorId !== currentUser.id && (
              <button
                type="button"
                aria-label="Report or block host"
                onClick={() => onOpenSafety(activeRoom.creatorId, activeRoom.creatorName, activeRoom.id)}
                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border-2 border-[#111111] bg-white text-[#111111]"
              >
                <ShieldAlert className="h-4 w-4" />
              </button>
            )}
            <a
              href="tel:112"
              className="neo-press inline-flex min-h-[40px] items-center gap-1 rounded-xl border-2 border-[#111111] bg-[#FF4D7D] px-3 text-xs font-bold text-[#111111]"
            >
              <PhoneCall className="h-3.5 w-3.5" /> 112
            </a>
          </div>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {messages.length === 0 ? (
            <div className="py-12 text-center text-xs font-bold text-[#4A4842]">
              Say hi to coordinate pickup point, bags, and who books the cab!
            </div>
          ) : (
            messages.map((m) => {
              const mine = m.senderId === currentUser.id;
              return (
                <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                  <span className="mb-1 text-[10px] font-bold text-[#4A4842]">
                    {mine ? 'You' : m.senderName} · {formatTimeOnlyIST(m.createdAt)}
                  </span>
                  <div
                    className={`max-w-[82%] rounded-2xl border-2 border-[#111111] px-3.5 py-2 text-sm font-medium text-[#111111] ${
                      mine ? 'bg-[#C9E265]' : 'bg-[#FAF7F0]'
                    }`}
                  >
                    {m.text}
                  </div>
                </div>
              );
            })
          )}
          <div ref={endRef} />
        </div>

        {readOnly ? (
          <div className="flex items-center justify-center gap-2 border-t-[2.5px] border-[#111111] bg-[#E6E3DB] px-4 py-3 text-xs font-bold text-[#111111]">
            <Lock className="h-4 w-4" />
            This trip is closed. Chat is read-only.
          </div>
        ) : (
          <form onSubmit={handleSend} className="flex gap-2 border-t-[2.5px] border-[#111111] bg-[#FAF7F0] p-3">
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Message your ride group..."
              maxLength={1000}
              className="min-h-[46px] flex-1 rounded-xl border-[2.5px] border-[#111111] bg-white px-3.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#6C4CF1]"
            />
            <Button type="submit" loading={sending} aria-label="Send message">
              <Send className="h-4 w-4" />
            </Button>
          </form>
        )}
      </Card>
    </div>
  );
}
