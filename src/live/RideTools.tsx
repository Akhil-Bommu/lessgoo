import React, { useEffect, useRef, useState } from 'react';
import type { LocationItem, Trip, TripMember } from './types';

const btn = 'inline-flex min-h-[44px] items-center justify-center rounded-2xl border-2 border-[#111111] px-3 text-center text-xs font-extrabold text-[#111111]';

function uberLink(from: LocationItem, to: LocationItem) {
  const q = new URLSearchParams({ action: 'setPickup' });
  const add = (key: string, place: LocationItem) => {
    if (place.latitude == null || place.longitude == null) return;
    q.set(`${key}[latitude]`, String(place.latitude));
    q.set(`${key}[longitude]`, String(place.longitude));
    q.set(`${key}[nickname]`, place.name);
  };
  add('pickup', from);
  add('dropoff', to);
  return `https://m.uber.com/ul/?${q}`;
}

type Check = { phase: 'off' | 'waiting' | 'asking' | 'alarm'; until: number; missed: number };

function SafetyCheck({ night, onAlarm }: { night: boolean; onAlarm: () => void }) {
  const [check, setCheck] = useState<Check>({ phase: 'off', until: 0, missed: 0 });
  const [minutes, setMinutes] = useState(10);
  const [now, setNow] = useState(Date.now());
  const audio = useRef<AudioContext | null>(null);
  const box = useRef<HTMLDivElement>(null);

  const wait = () => setCheck({ phase: 'waiting', until: Date.now() + minutes * 60000, missed: 0 });
  const alarm = () => setCheck({ phase: 'alarm', until: 0, missed: 3 });
  const stop = () => setCheck({ phase: 'off', until: 0, missed: 0 });

  const beep = () => {
    navigator.vibrate?.([300, 150, 300]);
    const ctx = audio.current;
    if (!ctx) return;
    const tone = ctx.createOscillator();
    tone.frequency.value = 880;
    tone.connect(ctx.destination);
    tone.start();
    tone.stop(ctx.currentTime + 0.4);
  };

  const start = () => {
    try {
      audio.current ??= new AudioContext();
    } catch {
      audio.current = null;
    }
    wait();
  };

  useEffect(() => {
    if (check.phase === 'off') return;
    const timer = setInterval(() => {
      const time = Date.now();
      setNow(time);
      if (check.phase === 'asking' || check.phase === 'alarm') beep();
      if (check.phase === 'waiting' && time >= check.until) {
        setCheck({ phase: 'asking', until: time + 60000, missed: 0 });
      } else if (check.phase === 'asking' && time >= check.until) {
        const missed = check.missed + 1;
        if (missed >= 3) alarm();
        else setCheck({ phase: 'asking', until: time + 60000, missed });
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [check]);

  useEffect(() => {
    if (check.phase === 'asking' || check.phase === 'alarm') box.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (check.phase === 'alarm') onAlarm();
  }, [check.phase]);

  const left = Math.max(0, Math.ceil((check.until - now) / 1000));

  return (
    <div ref={box} className={`space-y-2 rounded-2xl border-2 border-[#111111] p-3 ${check.phase === 'asking' || check.phase === 'alarm' ? 'bg-[#FFC83D]' : 'bg-white'}`}>
      {check.phase === 'off' && (
        <>
          <div className="text-xs font-extrabold text-[#111111]">{night ? 'Night ride: turn on safety check-ins' : 'Safety check-ins'}</div>
          <select className="w-full rounded-xl border-2 border-[#111111] bg-white p-2 text-xs font-bold" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
            <option value={10}>Ask me every 10 minutes</option>
            <option value={1}>Every 1 minute (demo)</option>
          </select>
          <button type="button" className={`${btn} w-full bg-[#C9E265]`} onClick={start}>Start check-ins</button>
        </>
      )}
      {check.phase === 'waiting' && <div className="text-xs font-bold text-[#111111]">Check-ins on. Next one in {left}s.</div>}
      {check.phase === 'asking' && (
        <>
          <div className="text-base font-extrabold text-[#111111]">Are you OK? ({check.missed + 1} of 3, {left}s)</div>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className={`${btn} bg-[#C9E265]`} onClick={wait}>Yes, I am OK</button>
            <button type="button" className={`${btn} bg-[#FF4D7D]`} onClick={alarm}>No, help me</button>
          </div>
        </>
      )}
      {check.phase === 'alarm' && (
        <div className="text-sm font-extrabold text-[#111111]">Help needed. Nobody has been told yet: use the buttons below.</div>
      )}
      {check.phase !== 'off' && (
        <button type="button" className="text-xs font-bold underline" onClick={stop}>Stop check-ins</button>
      )}
      <p className="text-[11px] text-[#4A4842]">Works only while this ride stays open on your screen.</p>
    </div>
  );
}

export default function RideTools({ trip, members, myId }: { trip: Trip; members: TripMember[]; myId: string }) {
  const [sos, setSos] = useState(false);
  const [spot, setSpot] = useState('');
  const [note, setNote] = useState('');

  const route = `${trip.fromLocation.name} to ${trip.toLocation.name}, ${trip.departureIst}`;
  const others = members.filter((m) => m.userId !== myId);
  const names = members.map((m) => m.fullName).join(', ');
  const maps = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(`${trip.fromLocation.name}, Hyderabad`)}&destination=${encodeURIComponent(`${trip.toLocation.name}, Hyderabad`)}`;
  const wa = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;

  const hour = Number(new Date(trip.departureAt).toLocaleString('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Kolkata' }));

  const openSos = () => {
    setSos(true);
    setNote('Finding your location...');
    if (!navigator.geolocation) return setNote('Location is not available on this device.');
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setSpot(`https://maps.google.com/?q=${p.coords.latitude},${p.coords.longitude}`);
        setNote('Location found.');
      },
      () => setNote('Location not shared. You can still call 112.'),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-3 gap-2">
        <a className={`${btn} bg-white`} href={uberLink(trip.fromLocation, trip.toLocation)} target="_blank" rel="noreferrer">Open Uber</a>
        <a className={`${btn} bg-white`} href="https://www.rapido.bike" target="_blank" rel="noreferrer">Open Rapido</a>
        <a className={`${btn} bg-white`} href={maps} target="_blank" rel="noreferrer">Route map</a>
      </div>
      <a className={`${btn} w-full bg-[#C9E265]`} href={wa(`My lessgoo ride: ${route}. Riding: ${names}.`)} target="_blank" rel="noreferrer">
        Share ride on WhatsApp
      </a>

      <SafetyCheck night={hour >= 21 || hour < 6} onAlarm={openSos} />

      {!sos ? (
        <button type="button" className={`${btn} w-full bg-[#FF4D7D]`} onClick={openSos}>SOS / I need help</button>
      ) : (
        <div className="space-y-2 rounded-2xl border-2 border-[#111111] bg-[#FFE4EC] p-3">
          <a className={`${btn} w-full bg-[#FF4D7D]`} href="tel:112">Call 112</a>
          <a className={`${btn} w-full bg-white`} href={wa(`I need help. Ride: ${route}. ${spot ? `My location: ${spot}` : ''}`)} target="_blank" rel="noreferrer">
            Send alert {spot ? 'with my location' : 'without location'}
          </a>
          {others.filter((m) => m.phone).map((m) => (
            <a key={m.userId} className={`${btn} w-full bg-white`} href={`tel:${m.phone}`}>Call {m.fullName}</a>
          ))}
          {!spot && (
            <button type="button" className={`${btn} w-full bg-white`} onClick={openSos}>Try location again</button>
          )}
          <p className="text-[11px] text-[#4A4842]">{note} Nothing is sent to police automatically.</p>
          <button type="button" className="text-xs font-bold underline" onClick={() => setSos(false)}>Close</button>
        </div>
      )}
    </div>
  );
}