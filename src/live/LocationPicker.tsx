import React, { useMemo, useState } from 'react';
import {
  Building2,
  Bus,
  ChevronDown,
  MapPin,
  Plane,
  Search,
  TrainFront,
  TramFront,
  X,
} from 'lucide-react';
import type { LocationItem, LocationType } from './types';

function typeIcon(type: LocationType) {
  switch (type) {
    case 'COLLEGE':
      return Building2;
    case 'RAILWAY':
      return TrainFront;
    case 'BUS':
      return Bus;
    case 'AIRPORT':
      return Plane;
    case 'METRO':
      return TramFront;
    default:
      return MapPin;
  }
}

export function locationTypeLabel(type: LocationType): string {
  switch (type) {
    case 'COLLEGE':
      return 'College';
    case 'RAILWAY':
      return 'Railway';
    case 'BUS':
      return 'Bus';
    case 'AIRPORT':
      return 'Airport';
    case 'METRO':
      return 'Metro';
    default:
      return 'Area';
  }
}

export function locationTypeColor(type: LocationType): string {
  switch (type) {
    case 'COLLEGE':
      return '#FFC83D';
    case 'AIRPORT':
      return '#ECE7FF';
    case 'RAILWAY':
      return '#C9E265';
    case 'BUS':
      return '#FFF2C6';
    case 'METRO':
      return '#FFE4EC';
    default:
      return '#EFECE3';
  }
}

export default function LocationPicker({
  label,
  placeholder = 'Select from list',
  value,
  options,
  onChange,
  locked = false,
  allowClear = false,
  clearLabel = 'Any place',
  helperText,
}: {
  label?: string;
  placeholder?: string;
  value: string;
  options: LocationItem[];
  onChange: (id: string) => void;
  locked?: boolean;
  allowClear?: boolean;
  clearLabel?: string;
  helperText?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const selected = useMemo(
    () => options.find((o) => o.id === value) || null,
    [options, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.name.toLowerCase().includes(q) ||
        o.area.toLowerCase().includes(q) ||
        o.type.toLowerCase().includes(q) ||
        o.shortName.toLowerCase().includes(q)
    );
  }, [options, query]);

  const SelectedIcon = selected ? typeIcon(selected.type) : MapPin;

  return (
    <div className="min-w-0">
      {label && (
        <div className="mb-1 flex items-center justify-between gap-2 text-xs font-bold text-[#111111]">
          <span>{label}</span>
          {locked && (
            <span className="font-mono text-[10px] font-bold uppercase text-[#4A4842]">
              Your college
            </span>
          )}
        </div>
      )}

      <button
        type="button"
        disabled={locked}
        onClick={() => {
          setQuery('');
          setOpen(true);
        }}
        className={`flex min-h-[48px] w-full items-center justify-between gap-2 rounded-xl border-[2.5px] border-[#111111] px-3 py-2 text-left transition-colors ${
          locked ? 'cursor-default bg-[#FFF2C6]' : 'bg-[#FAF7F0] hover:bg-white'
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          <SelectedIcon className="h-4 w-4 shrink-0 text-[#111111]" />
          <div className="min-w-0">
            <div className="truncate text-sm font-bold text-[#111111]">
              {selected ? selected.name : placeholder}
            </div>
            {selected && (
              <div className="truncate text-[11px] font-medium text-[#4A4842]">
                {selected.area ? `${selected.area} · ` : ''}
                {locationTypeLabel(selected.type)}
              </div>
            )}
          </div>
        </div>
        {!locked && <ChevronDown className="h-4 w-4 shrink-0 text-[#111111]" />}
      </button>

      {helperText && <p className="mt-1 text-[11px] text-[#4A4842]">{helperText}</p>}

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#111111]/55 p-0 sm:items-center sm:p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-label={label || 'Choose location'}
            className="flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-t-[24px] border-[3px] border-[#111111] bg-[#FAF7F0] neo-shadow-lg sm:rounded-[24px]"
          >
            <div className="flex items-center justify-between border-b-[2.5px] border-[#111111] bg-white px-4 py-3">
              <div>
                <h3 className="font-display text-lg font-extrabold text-[#111111]">
                  {label || 'Choose location'}
                </h3>
                <p className="text-[11px] font-medium text-[#4A4842]">
                  Search and pick from the fixed Hyderabad list (no custom typing).
                </p>
              </div>
              <button
                type="button"
                aria-label="Close location picker"
                onClick={() => setOpen(false)}
                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border-2 border-[#111111] bg-[#FAF7F0] text-[#111111]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="border-b-2 border-[#111111]/15 bg-white px-4 py-3">
              <div className="flex min-h-[46px] items-center gap-2 rounded-xl border-[2.5px] border-[#111111] bg-[#FAF7F0] px-3">
                <Search className="h-4 w-4 shrink-0 text-[#4A4842]" />
                <input
                  type="text"
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search name, area, or type (metro, railway...)"
                  className="w-full bg-transparent text-sm font-bold text-[#111111] outline-none placeholder:font-medium placeholder:text-[#6B675E]"
                />
                {query && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setQuery('')}
                    className="p-1 text-[#4A4842] hover:text-[#111111]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {allowClear && (
                <button
                  type="button"
                  onClick={() => {
                    onChange('');
                    setOpen(false);
                  }}
                  className={`flex min-h-[48px] w-full items-center justify-between rounded-xl border-2 border-[#111111] px-3.5 py-2 text-left text-sm font-bold ${
                    value === '' ? 'bg-[#C9E265]' : 'bg-white hover:bg-[#EFECE3]'
                  }`}
                >
                  <span>{clearLabel}</span>
                </button>
              )}

              {filtered.length === 0 ? (
                <div className="rounded-xl border-2 border-dashed border-[#111111] bg-white p-6 text-center text-xs font-bold text-[#4A4842]">
                  No Hyderabad locations match &ldquo;{query}&rdquo;.
                </div>
              ) : (
                filtered.map((loc) => {
                  const Icon = typeIcon(loc.type);
                  const active = loc.id === value;
                  return (
                    <button
                      key={loc.id}
                      type="button"
                      onClick={() => {
                        onChange(loc.id);
                        setOpen(false);
                      }}
                      className={`neo-press flex min-h-[52px] w-full items-center justify-between gap-2 rounded-xl border-2 border-[#111111] px-3.5 py-2 text-left ${
                        active ? 'bg-[#FFC83D]' : 'bg-white hover:bg-[#FFF2C6]'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          style={{ backgroundColor: locationTypeColor(loc.type) }}
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 border-[#111111]"
                        >
                          <Icon className="h-4 w-4 text-[#111111]" />
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-extrabold text-[#111111]">
                            {loc.name}
                          </div>
                          <div className="truncate text-[11px] font-medium text-[#4A4842]">
                            {loc.area ? loc.area : 'Hyderabad'}
                          </div>
                        </div>
                      </div>
                      <span
                        style={{ backgroundColor: locationTypeColor(loc.type) }}
                        className="shrink-0 rounded-md border-[1.5px] border-[#111111] px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#111111]"
                      >
                        {locationTypeLabel(loc.type)}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
