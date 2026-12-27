import React, { useState } from 'react';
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

export default function RideTools({ trip, members, myId }: { trip: Trip; members: TripMember[]; myId: string }) {
  const [sos, setSos] = useState(false);
  const [spot, setSpot] = useState('');
  const [note, setNote] = useState('');

  const route = `${trip.fromLocation.name} to ${trip.toLocation.name}, ${trip.departureIst}`;
  const others = members.filter((m) => m.userId !== myId);
  const names = members.map((m) => m.fullName).join(', ');
  const maps = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(`${trip.fromLocation.name}, Hyderabad`)}&destination=${encodeURIComponent(`${trip.toLocation.name}, Hyderabad`)}`;
  const wa = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;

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
          <p className="text-[11px] text-[#4A4842]">{note} Nothing is sent to police automatically.</p>
          <button type="button" className="text-xs font-bold underline" onClick={() => setSos(false)}>Close</button>
        </div>
      )}
    </div>
  );
}