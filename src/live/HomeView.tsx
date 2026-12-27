import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  BellPlus,
  Building2,
  Luggage,
  Plus,
  Search,
  Share2,
  Users,
} from 'lucide-react';
import { apiFetch, ApiError } from './api';
import LocationPicker, { locationTypeColor, locationTypeLabel } from './LocationPicker';
import type { GenderRule, LocationItem, Trip, User } from './types';
import {
  Badge,
  BottomSheet,
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorState,
  formatRupees,
  Input,
  SkeletonCard,
  useToast,
} from './ui';

const CARD_PALETTE = ['#FFFFFF', '#FFC83D', '#ECE7FF', '#C9E265'];

function defaultDepartureLocal(): string {
  const d = new Date(Date.now() + 4 * 3600 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function HomeView({
  user,
  onOpenTrip,
}: {
  user: User;
  onOpenTrip: (tripId: string) => void;
}) {
  const { showToast } = useToast();
  const [locations, setLocations] = useState<LocationItem[]>([]);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Direction: true = College -> Hyderabad place; false = Hyderabad place -> College
  const [fromCollege, setFromCollege] = useState(true);
  const [placeFilterId, setPlaceFilterId] = useState('');
  const [date, setDate] = useState('');
  const [genderFilter, setGenderFilter] = useState<'ALL' | 'FEMALE_ONLY'>('ALL');

  // Create Trip sheet
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [cFromCollege, setCFromCollege] = useState(true);
  const [cPlaceId, setCPlaceId] = useState('');
  const [cDeparture, setCDeparture] = useState(defaultDepartureLocal());
  const [cSeats, setCSeats] = useState('4');
  const [cFareRupees, setCFareRupees] = useState('1200');
  const [cLuggage, setCLuggage] = useState('2');
  const [cGenderRule, setCGenderRule] = useState<GenderRule>('ANY');
  const [cNotes, setCNotes] = useState('');

  const colleges = useMemo(
    () => locations.filter((l) => l.type === 'COLLEGE'),
    [locations]
  );
  const places = useMemo(
    () => locations.filter((l) => l.type !== 'COLLEGE'),
    [locations]
  );
  const myCollege = useMemo(
    () => colleges.find((c) => c.id === user.collegeId) || user.college || null,
    [colleges, user.collegeId, user.college]
  );

  const loadLocations = useCallback(async () => {
    try {
      const res = await apiFetch<{ results: LocationItem[] }>('/locations');
      setLocations(res.results);
      const firstPlace = res.results.find((l) => l.type !== 'COLLEGE');
      if (firstPlace && !cPlaceId) {
        const rgia = res.results.find((l) => l.id === 'plc-rgia');
        setCPlaceId((rgia || firstPlace).id);
      }
    } catch {
      // ignore
    }
  }, [cPlaceId]);

  // Derived From/To IDs for search
  const searchFromId = fromCollege ? (placeFilterId ? user.collegeId : '') : placeFilterId;
  const searchToId = fromCollege ? placeFilterId : (placeFilterId ? user.collegeId : '');

  const searchTrips = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (placeFilterId) {
        params.set('fromLocationId', searchFromId);
        params.set('toLocationId', searchToId);
      }
      if (date) params.set('date', date);
      if (genderFilter === 'FEMALE_ONLY') params.set('genderRule', 'FEMALE_ONLY');
      const res = await apiFetch<{ results: Trip[] }>(`/trips/search?${params.toString()}`);
      setTrips(res.results);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load trips.');
    } finally {
      setLoading(false);
    }
  }, [placeFilterId, searchFromId, searchToId, date, genderFilter]);

  useEffect(() => {
    loadLocations();
  }, [loadLocations]);

  useEffect(() => {
    searchTrips();
  }, [searchTrips]);

  const handleSwapSearch = () => {
    setFromCollege((prev) => !prev);
  };

  const handleSwapCreate = () => {
    setCFromCollege((prev) => !prev);
  };

  const handleCreateTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cPlaceId) {
      showToast('Pick a Hyderabad place from the searchable list.', 'error');
      return;
    }
    const cFrom = cFromCollege ? user.collegeId : cPlaceId;
    const cTo = cFromCollege ? cPlaceId : user.collegeId;
    setCreating(true);
    try {
      const farePaise = Math.round(Number(cFareRupees) * 100);
      const res = await apiFetch<{ trip: Trip }>('/trips', {
        method: 'POST',
        body: {
          fromLocationId: cFrom,
          toLocationId: cTo,
          departureAt: new Date(cDeparture).toISOString(),
          totalSeats: Number(cSeats),
          totalFarePaise: farePaise,
          luggageLimit: Number(cLuggage),
          genderRule: cGenderRule,
          notes: cNotes,
        },
      });
      setCreateOpen(false);
      setCNotes('');
      showToast('Ride posted for your college! Matching alerts notified.', 'success');
      searchTrips();
      onOpenTrip(res.trip.id);
    } catch (err) {
      if (err instanceof ApiError) showToast(err.message, 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleNotifyMe = async () => {
    const placeId = placeFilterId || cPlaceId || places[0]?.id;
    if (!placeId) {
      showToast('Pick a Hyderabad place to set an alert.', 'error');
      return;
    }
    const f = fromCollege ? user.collegeId : placeId;
    const t = fromCollege ? placeId : user.collegeId;
    try {
      const res = await apiFetch<{ message: string }>('/notify-alerts', {
        method: 'POST',
        body: { fromLocationId: f, toLocationId: t, travelDate: date || undefined },
      });
      showToast(res.message, 'success');
    } catch (err) {
      if (err instanceof ApiError) showToast(err.message, 'error');
    }
  };

  const whatsappHref = () => {
    const colName = myCollege?.shortName || 'Campus';
    const placeObj = places.find((l) => l.id === placeFilterId);
    const placeName = placeObj?.name || 'Hyderabad';
    const f = fromCollege ? colName : placeName;
    const t = fromCollege ? placeName : colName;
    const text = `Anyone from ${colName} splitting a cab from ${f} to ${t}${date ? ` on ${date}` : ''}? Join me on lessgoo!`;
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  };

  const myCollegeOptions = myCollege ? [myCollege] : colleges;

  return (
    <div className="space-y-5">
      {/* Hero / Search panel */}
      <Card color="#FFFFFF" className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-lg border-2 border-[#111111] bg-[#FFC83D] px-2.5 py-1 text-[11px] font-extrabold text-[#111111]">
              <Building2 className="h-3.5 w-3.5" />
              <span>{myCollege?.name || 'Your college'} · Same-college rides</span>
            </div>
            <h1 className="font-display text-2xl font-extrabold text-[#111111] sm:text-3xl">
              Find your ride, {user.fullName.split(' ')[0]}
            </h1>
            <p className="mt-0.5 text-sm text-[#4A4842]">
              Pick from verified Hyderabad locations. Only classmates from your college can see and join your rides.
            </p>
          </div>
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            Post a ride
          </Button>
        </div>

        {/* Route Search Row with Swap Button */}
        <div className="mt-4 grid grid-cols-1 items-end gap-3 lg:grid-cols-[1fr_auto_1fr_170px_auto]">
          {fromCollege ? (
            <LocationPicker
              label="Starting point (College)"
              value={user.collegeId}
              options={myCollegeOptions}
              onChange={() => {}}
              locked
            />
          ) : (
            <LocationPicker
              label="Starting point (Hyderabad place)"
              placeholder="Any Hyderabad place"
              value={placeFilterId}
              options={places}
              onChange={setPlaceFilterId}
              allowClear
              clearLabel="Any Hyderabad place"
            />
          )}

          <button
            type="button"
            onClick={handleSwapSearch}
            title="Swap starting point and destination for trips back to college"
            aria-label="Swap starting point and destination"
            className="neo-press flex min-h-[48px] min-w-[48px] items-center justify-center gap-1.5 rounded-xl border-[2.5px] border-[#111111] bg-[#FFC83D] px-3 text-xs font-extrabold text-[#111111] neo-shadow-sm lg:w-[48px] lg:px-0"
          >
            <ArrowLeftRight className="h-4 w-4" />
            <span className="lg:hidden">Swap direction</span>
          </button>

          {fromCollege ? (
            <LocationPicker
              label="Destination (Hyderabad place)"
              placeholder="Any Hyderabad place"
              value={placeFilterId}
              options={places}
              onChange={setPlaceFilterId}
              allowClear
              clearLabel="Any Hyderabad place"
            />
          ) : (
            <LocationPicker
              label="Destination (College)"
              value={user.collegeId}
              options={myCollegeOptions}
              onChange={() => {}}
              locked
            />
          )}

          <div>
            <div className="mb-1 text-xs font-bold text-[#111111]">Travel date</div>
            <input
              aria-label="Travel date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="min-h-[48px] w-full rounded-xl border-[2.5px] border-[#111111] bg-[#FAF7F0] px-3 text-sm font-bold text-[#111111]"
            />
          </div>

          <Button variant="purple" onClick={searchTrips} className="min-h-[48px]">
            <Search className="h-4 w-4" />
            Search
          </Button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Chip
            label={fromCollege ? 'College → Hyderabad' : 'Hyderabad → College'}
            accentColor="#C9E265"
            selected
            onClick={handleSwapSearch}
          />
          <Chip label="All open" selected={genderFilter === 'ALL'} onClick={() => setGenderFilter('ALL')} />
          {user.gender === 'FEMALE' && (
            <Chip
              label="Female only"
              accentColor="#FF4D7D"
              selected={genderFilter === 'FEMALE_ONLY'}
              onClick={() => setGenderFilter('FEMALE_ONLY')}
            />
          )}
          {(placeFilterId || date || genderFilter !== 'ALL' || !fromCollege) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setFromCollege(true);
                setPlaceFilterId('');
                setDate('');
                setGenderFilter('ALL');
              }}
            >
              Reset
            </Button>
          )}
        </div>
      </Card>

      {/* Results */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={searchTrips} />
      ) : trips.length === 0 ? (
        <EmptyState
          title="No matching rides yet"
          message={`No open ${myCollege?.shortName || 'college'} rides match this filter. Set a Notify Me alert, share on WhatsApp, or post your own plan.`}
          action={
            <>
              <Button variant="primary" size="sm" onClick={handleNotifyMe}>
                <BellPlus className="h-4 w-4" />
                Notify me
              </Button>
              <a
                href={whatsappHref()}
                target="_blank"
                rel="noreferrer"
                className="neo-press inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-[2.5px] border-[#111111] bg-[#C9E265] px-3.5 text-xs font-bold text-[#111111] neo-shadow-sm"
              >
                <Share2 className="h-4 w-4" />
                Share on WhatsApp
              </a>
              <Button variant="secondary" size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" />
                Create trip
              </Button>
            </>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {trips.map((trip, i) => {
            const bg = trip.genderRule === 'FEMALE_ONLY' ? '#FFE4EC' : CARD_PALETTE[i % CARD_PALETTE.length];
            const nonCollege =
              trip.fromLocation.type === 'COLLEGE' ? trip.toLocation : trip.fromLocation;
            return (
              <Card key={trip.id} color={bg} onClick={() => onOpenTrip(trip.id)} className="flex flex-col justify-between">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge status={trip.status} />
                      <span
                        style={{ backgroundColor: locationTypeColor(nonCollege.type) }}
                        className="rounded-md border-[1.5px] border-[#111111] px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#111111]"
                      >
                        {locationTypeLabel(nonCollege.type)}
                      </span>
                      {trip.genderRule === 'FEMALE_ONLY' && <Badge status="FEMALE_ONLY" />}
                      {trip.isInitiator && <Badge status="ACCEPTED" labelOverride="Your ride" />}
                    </div>
                    <span className="font-mono text-xs font-bold text-[#111111]">
                      {trip.departureIst}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2 font-display text-xl font-extrabold text-[#111111]">
                    <span>{trip.fromLocation.shortName}</span>
                    <ArrowRight className="h-4 w-4 shrink-0" />
                    <span>{trip.toLocation.shortName}</span>
                  </div>

                  <p className="mt-1 text-xs font-medium text-[#4A4842]">
                    Host: <strong className="text-[#111111]">{trip.creatorName}</strong>
                    {trip.notes ? ` · ${trip.notes}` : ''}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t-2 border-[#111111]/15 pt-3">
                  <div className="flex items-center gap-3 text-xs font-bold text-[#111111]">
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" />
                      {trip.availableSeats}/{trip.totalSeats} seats left
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Luggage className="h-3.5 w-3.5" />
                      {trip.luggageLimit} bags
                    </span>
                  </div>
                  <div className="text-right">
                    <div className="font-display text-xl font-extrabold tabular-nums text-[#111111]">
                      {formatRupees(trip.perPersonIfFullPaise)}
                      <span className="ml-1 font-sans text-[11px] font-bold text-[#4A4842]">/person</span>
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create Trip Sheet */}
      <BottomSheet open={createOpen} onClose={() => setCreateOpen(false)} title="Post a new ride">
        <form onSubmit={handleCreateTrip} className="space-y-3.5">
          <div className="rounded-xl border-2 border-[#111111] bg-[#FFF2C6] px-3 py-2 text-xs font-bold text-[#111111]">
            Rule enforced on server: one end must be <strong>{myCollege?.name || 'your college'}</strong> and the other end must be a Hyderabad place.
          </div>

          <div className="space-y-2">
            {cFromCollege ? (
              <LocationPicker
                label="Starting point (College)"
                value={user.collegeId}
                options={myCollegeOptions}
                onChange={() => {}}
                locked
              />
            ) : (
              <LocationPicker
                label="Starting point (Hyderabad place)"
                placeholder="Search Hyderabad place..."
                value={cPlaceId}
                options={places}
                onChange={setCPlaceId}
              />
            )}

            <button
              type="button"
              onClick={handleSwapCreate}
              className="neo-press flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border-2 border-[#111111] bg-[#FFC83D] text-xs font-extrabold text-[#111111]"
            >
              <ArrowLeftRight className="h-4 w-4" />
              Swap direction ({cFromCollege ? 'make it back to college' : 'start from college'})
            </button>

            {cFromCollege ? (
              <LocationPicker
                label="Destination (Hyderabad place)"
                placeholder="Search Hyderabad place..."
                value={cPlaceId}
                options={places}
                onChange={setCPlaceId}
              />
            ) : (
              <LocationPicker
                label="Destination (College)"
                value={user.collegeId}
                options={myCollegeOptions}
                onChange={() => {}}
                locked
              />
            )}
          </div>

          <Input label="Departure date & time" type="datetime-local" value={cDeparture} onChange={(e) => setCDeparture(e.target.value)} required />

          <div className="grid grid-cols-3 gap-2.5">
            <Input label="Seats (2–8)" type="number" min={2} max={8} value={cSeats} onChange={(e) => setCSeats(e.target.value)} required />
            <Input label="Total fare (₹)" type="number" min={0} value={cFareRupees} onChange={(e) => setCFareRupees(e.target.value)} required />
            <Input label="Max bags" type="number" min={0} max={10} value={cLuggage} onChange={(e) => setCLuggage(e.target.value)} required />
          </div>

          {user.gender === 'FEMALE' && (
            <div>
              <div className="mb-1.5 text-xs font-bold text-[#111111]">Who can join?</div>
              <div className="flex gap-2">
                <Chip label="Anyone" selected={cGenderRule === 'ANY'} onClick={() => setCGenderRule('ANY')} />
                <Chip label="Female only" accentColor="#FF4D7D" selected={cGenderRule === 'FEMALE_ONLY'} onClick={() => setCGenderRule('FEMALE_ONLY')} />
              </div>
            </div>
          )}

          <Input label="Short note (optional)" value={cNotes} onChange={(e) => setCNotes(e.target.value)} placeholder="e.g. Main Gate pickup, splitting Uber XL" />

          <Button type="submit" fullWidth loading={creating}>
            Publish ride
          </Button>
        </form>
      </BottomSheet>
    </div>
  );
}
