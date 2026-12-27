import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  Car,
  MessageSquare,
  Search,
  User as UserIcon,
} from 'lucide-react';
import { apiFetch, getStoredToken, setStoredToken, setUnauthorizedHandler } from './api';
import ChatView from './ChatView';
import FareSplitSheet from './FareSplitSheet';
import HomeView from './HomeView';
import MyTripsView from './MyTripsView';
import NotificationsView from './NotificationsView';
import { OfflineIndicator } from './OfflineIndicator';
import OnboardingFlow from './OnboardingFlow';
import ProfileView from './ProfileView';
import { PWAInstallButton } from './PWAInstallButton';
import SafetySheet from './SafetySheet';
import TripDetailSheet from './TripDetailSheet';
import type { User } from './types';
import { ToastProvider, useToast } from './ui';

type TabId = 'home' | 'trips' | 'chats' | 'alerts' | 'profile';

const TABS: { id: TabId; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'home', label: 'Find', icon: Search },
  { id: 'trips', label: 'Trips', icon: Car },
  { id: 'chats', label: 'Chats', icon: MessageSquare },
  { id: 'alerts', label: 'Alerts', icon: Bell },
  { id: 'profile', label: 'Me', icon: UserIcon },
];

function LiveShell() {
  const { showToast } = useToast();
  const [booting, setBooting] = useState(true);
  const [splashDone, setSplashDone] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [forceIntro, setForceIntro] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setSplashDone(true), 1750);
    return () => clearTimeout(t);
  }, []);

  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [unreadCount, setUnreadCount] = useState(0);
  const [refreshTick, setRefreshTick] = useState(0);

  // Contextual overlays
  const [detailTripId, setDetailTripId] = useState<string | null>(null);
  const [splitTripId, setSplitTripId] = useState<string | null>(null);
  const [chatTripId, setChatTripId] = useState<string | null>(null);
  const [safetyTarget, setSafetyTarget] = useState<{ userId: string; name: string; tripId: string } | null>(null);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
      showToast('Session ended. Please log in again.', 'error');
    });
    return () => setUnauthorizedHandler(null);
  }, [showToast]);

  // Restore session if bearer token exists
  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setBooting(false);
      return;
    }
    apiFetch<{ user: User }>('/auth/me')
      .then((res) => setUser(res.user))
      .catch(() => setStoredToken(null))
      .finally(() => setBooting(false));
  }, []);

  const fetchUnread = useCallback(async () => {
    if (!user || user.status !== 'VERIFIED') return;
    try {
      const res = await apiFetch<{ unreadCount: number }>('/notifications');
      setUnreadCount(res.unreadCount);
    } catch {
      // ignore
    }
  }, [user]);

  useEffect(() => {
    fetchUnread();
  }, [fetchUnread, refreshTick]);

  const handleLogout = async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setStoredToken(null);
    setUser(null);
    setForceIntro(false);
    setActiveTab('home');
  };

  // Always show the yellow splash screen on every fresh app launch (closing & reopening)
  if (!splashDone || booting) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FFC83D] px-6 text-center">
        <div className="animate-bounce-logo rounded-[28px] border-[3px] border-[#111111] bg-white px-8 py-5 neo-shadow-lg">
          <div className="font-display text-5xl font-extrabold tracking-tight text-[#111111] sm:text-6xl">
            lessgoo
          </div>
          <p className="mt-1 text-xs font-bold uppercase tracking-widest text-[#4A4842]">
            Verified College Ride Split
          </p>
        </div>
        <div className="relative mt-10 h-12 w-72 overflow-hidden border-b-[3px] border-dashed border-[#111111]">
          <div className="animate-drive absolute bottom-1 flex items-center gap-1 rounded-full border-2 border-[#111111] bg-[#111111] px-3 py-1 text-[#FFC83D]">
            <Car className="h-5 w-5" />
            <span className="font-mono text-[10px] font-bold">CAB SPLIT</span>
          </div>
        </div>
      </div>
    );
  }

  if (!user || forceIntro) {
    let seenIntro = false;
    try {
      seenIntro = localStorage.getItem('lessgoo_seen_intro') === '1';
    } catch {
      seenIntro = false;
    }
    return (
      <OnboardingFlow
        startAtAuth={seenIntro && !forceIntro}
        skipSplash
        onAuthenticated={(u) => {
          setForceIntro(false);
          setUser(u);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF7F0] text-[#111111]">
      {/* Sticky responsive top bar */}
      <header className="sticky top-0 z-30 border-b-[3px] border-[#111111] bg-[#FAF7F0]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="whitespace-nowrap shrink-0 font-display text-2xl font-extrabold tracking-tight text-[#111111]"
          >
            lessgoo
          </button>

          {/* Desktop 5-tab nav */}
          <nav className="hidden items-center gap-1.5 rounded-2xl border-[2.5px] border-[#111111] bg-[#111111] p-1 lg:flex">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl px-4 text-xs font-bold transition-colors ${
                    active ? 'bg-[#FFC83D] text-[#111111]' : 'text-[#FAF7F0] hover:bg-white/10'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{tab.label}</span>
                  {tab.id === 'alerts' && unreadCount > 0 && (
                    <span className="ml-0.5 rounded-full bg-[#FF4D7D] px-1.5 py-0.5 text-[10px] font-extrabold text-[#111111]">
                      {unreadCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <PWAInstallButton compact />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 pt-6 pb-28 sm:px-6 lg:pb-12">
        {activeTab === 'home' && (
          <HomeView
            key={`home-${refreshTick}`}
            user={user}
            onOpenTrip={(id) => setDetailTripId(id)}
          />
        )}
        {activeTab === 'trips' && (
          <MyTripsView
            key={`trips-${refreshTick}`}
            onOpenTrip={(id) => setDetailTripId(id)}
            onOpenChat={(id) => {
              setChatTripId(id);
              setActiveTab('chats');
            }}
            onOpenSplit={(id) => setSplitTripId(id)}
          />
        )}
        {activeTab === 'chats' && (
          <ChatView
            currentUser={user}
            initialTripId={chatTripId}
            onOpenSafety={(userId, name, tripId) => setSafetyTarget({ userId, name, tripId })}
          />
        )}
        {activeTab === 'alerts' && (
          <NotificationsView
            onOpenTrip={(id) => setDetailTripId(id)}
            onUnreadChange={setUnreadCount}
          />
        )}
        {activeTab === 'profile' && (
          <ProfileView
            user={user}
            onLogout={handleLogout}
            onReplayIntro={() => setForceIntro(true)}
          />
        )}
      </main>

      {/* Floating black neo-brutalist bottom tab bar (mobile / tablet) */}
      <nav
        aria-label="Primary navigation"
        className="fixed bottom-3 left-3 right-3 z-40 mx-auto max-w-lg lg:hidden"
      >
        <div className="grid grid-cols-5 gap-1 rounded-[22px] border-[2.5px] border-[#111111] bg-[#111111] p-1.5 neo-shadow-lg">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative flex min-h-[48px] flex-col items-center justify-center rounded-2xl text-[10px] font-bold transition-colors ${
                  active ? 'bg-[#FFC83D] text-[#111111]' : 'text-[#FAF7F0]'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="mt-0.5">{tab.label}</span>
                {tab.id === 'alerts' && unreadCount > 0 && (
                  <span className="absolute top-1 right-2 h-2 w-2 rounded-full bg-[#FF4D7D]" />
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Contextual sheets */}
      <TripDetailSheet
        open={Boolean(detailTripId)}
        onClose={() => setDetailTripId(null)}
        tripId={detailTripId}
        currentUser={user}
        onOpenChat={(id) => {
          setDetailTripId(null);
          setChatTripId(id);
          setActiveTab('chats');
        }}
        onOpenSplit={(id) => {
          setDetailTripId(null);
          setSplitTripId(id);
        }}
        onOpenSafety={(userId, name, tripId) => setSafetyTarget({ userId, name, tripId })}
        onMutated={() => setRefreshTick((n) => n + 1)}
      />

      <FareSplitSheet
        open={Boolean(splitTripId)}
        onClose={() => setSplitTripId(null)}
        tripId={splitTripId}
      />

      <SafetySheet
        open={Boolean(safetyTarget)}
        onClose={() => setSafetyTarget(null)}
        targetUserId={safetyTarget?.userId || ''}
        targetUserName={safetyTarget?.name || 'Student'}
        tripId={safetyTarget?.tripId || null}
        onBlocked={() => {
          setDetailTripId(null);
          setRefreshTick((n) => n + 1);
        }}
      />

      <OfflineIndicator />
    </div>
  );
}

export default function LessgooLiveApp() {
  return (
    <ToastProvider>
      <LiveShell />
    </ToastProvider>
  );
}
