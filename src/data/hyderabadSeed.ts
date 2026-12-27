/**
 * Canonical real Hyderabad locations list for lessgoo.
 * Coordinates are intentionally empty (null / "") — do NOT guess them.
 * Export the CSV template, fill latitude & longitude from a map, and import.
 */
export type HyderabadLocationType = 'COLLEGE' | 'RAILWAY' | 'BUS' | 'AIRPORT' | 'METRO' | 'AREA';

export interface SeedHyderabadLocation {
  id: string;
  name: string;
  area: string;
  type: HyderabadLocationType;
  shortName: string;
  latitude: null;
  longitude: null;
  isActive: boolean;
  sortOrder: number;
}

export const HYDERABAD_COLLEGES: SeedHyderabadLocation[] = [
  { id: 'col-ace', name: 'ACE Engineering College', area: 'Ghatkesar', type: 'COLLEGE', shortName: 'ACE Engg', latitude: null, longitude: null, isActive: true, sortOrder: 10 },
  { id: 'col-anurag', name: 'Anurag University', area: 'Ghatkesar', type: 'COLLEGE', shortName: 'Anurag Univ', latitude: null, longitude: null, isActive: true, sortOrder: 20 },
  { id: 'col-sreenidhi', name: 'Sreenidhi', area: 'Ghatkesar', type: 'COLLEGE', shortName: 'Sreenidhi', latitude: null, longitude: null, isActive: true, sortOrder: 30 },
  { id: 'col-vbit', name: 'VBIT', area: 'Ghatkesar', type: 'COLLEGE', shortName: 'VBIT', latitude: null, longitude: null, isActive: true, sortOrder: 40 },
  { id: 'col-cvr', name: 'CVR', area: 'Ibrahimpatnam', type: 'COLLEGE', shortName: 'CVR', latitude: null, longitude: null, isActive: true, sortOrder: 50 },
  { id: 'col-cbit', name: 'CBIT', area: 'Gandipet', type: 'COLLEGE', shortName: 'CBIT', latitude: null, longitude: null, isActive: true, sortOrder: 60 },
  { id: 'col-mgit', name: 'MGIT', area: 'Gandipet', type: 'COLLEGE', shortName: 'MGIT', latitude: null, longitude: null, isActive: true, sortOrder: 70 },
  { id: 'col-vasavi', name: 'Vasavi', area: 'Ibrahimbagh', type: 'COLLEGE', shortName: 'Vasavi', latitude: null, longitude: null, isActive: true, sortOrder: 80 },
  { id: 'col-vnrvjiet', name: 'VNRVJIET', area: 'Bachupally', type: 'COLLEGE', shortName: 'VNRVJIET', latitude: null, longitude: null, isActive: true, sortOrder: 90 },
  { id: 'col-griet', name: 'GRIET', area: 'Bachupally', type: 'COLLEGE', shortName: 'GRIET', latitude: null, longitude: null, isActive: true, sortOrder: 100 },
  { id: 'col-jntuh', name: 'JNTUH', area: 'Kukatpally', type: 'COLLEGE', shortName: 'JNTUH', latitude: null, longitude: null, isActive: true, sortOrder: 110 },
  { id: 'col-ouce', name: 'Osmania University College of Engineering', area: '', type: 'COLLEGE', shortName: 'OUCE', latitude: null, longitude: null, isActive: true, sortOrder: 120 },
  { id: 'col-mvsr', name: 'MVSR', area: 'Nadergul', type: 'COLLEGE', shortName: 'MVSR', latitude: null, longitude: null, isActive: true, sortOrder: 130 },
  { id: 'col-iiith', name: 'IIIT Hyderabad', area: 'Gachibowli', type: 'COLLEGE', shortName: 'IIIT Hyd', latitude: null, longitude: null, isActive: true, sortOrder: 140 },
];

export const HYDERABAD_PLACES: SeedHyderabadLocation[] = [
  { id: 'plc-secunderabad', name: 'Secunderabad Station', area: 'Secunderabad', type: 'RAILWAY', shortName: 'Secunderabad Stn', latitude: null, longitude: null, isActive: true, sortOrder: 210 },
  { id: 'plc-nampally', name: 'Hyderabad Deccan (Nampally)', area: 'Nampally', type: 'RAILWAY', shortName: 'Nampally Stn', latitude: null, longitude: null, isActive: true, sortOrder: 220 },
  { id: 'plc-kacheguda', name: 'Kacheguda Station', area: 'Kacheguda', type: 'RAILWAY', shortName: 'Kacheguda Stn', latitude: null, longitude: null, isActive: true, sortOrder: 230 },
  { id: 'plc-cherlapally', name: 'Cherlapally Terminal', area: 'Cherlapally', type: 'RAILWAY', shortName: 'Cherlapally', latitude: null, longitude: null, isActive: true, sortOrder: 240 },
  { id: 'plc-mgbs', name: 'MGBS', area: 'Imlibun', type: 'BUS', shortName: 'MGBS', latitude: null, longitude: null, isActive: true, sortOrder: 310 },
  { id: 'plc-jbs', name: 'JBS', area: 'Secunderabad', type: 'BUS', shortName: 'JBS', latitude: null, longitude: null, isActive: true, sortOrder: 320 },
  { id: 'plc-rgia', name: 'Rajiv Gandhi International Airport', area: 'Shamshabad', type: 'AIRPORT', shortName: 'RGIA Airport', latitude: null, longitude: null, isActive: true, sortOrder: 410 },
  { id: 'plc-uppal', name: 'Uppal', area: 'Uppal', type: 'METRO', shortName: 'Uppal', latitude: null, longitude: null, isActive: true, sortOrder: 510 },
  { id: 'plc-lb-nagar', name: 'LB Nagar', area: 'LB Nagar', type: 'METRO', shortName: 'LB Nagar', latitude: null, longitude: null, isActive: true, sortOrder: 520 },
  { id: 'plc-dilsukhnagar', name: 'Dilsukhnagar', area: 'Dilsukhnagar', type: 'METRO', shortName: 'Dilsukhnagar', latitude: null, longitude: null, isActive: true, sortOrder: 530 },
  { id: 'plc-tarnaka', name: 'Tarnaka', area: 'Tarnaka', type: 'METRO', shortName: 'Tarnaka', latitude: null, longitude: null, isActive: true, sortOrder: 540 },
  { id: 'plc-habsiguda', name: 'Habsiguda', area: 'Habsiguda', type: 'METRO', shortName: 'Habsiguda', latitude: null, longitude: null, isActive: true, sortOrder: 550 },
  { id: 'plc-ameerpet', name: 'Ameerpet', area: 'Ameerpet', type: 'METRO', shortName: 'Ameerpet', latitude: null, longitude: null, isActive: true, sortOrder: 560 },
  { id: 'plc-kukatpally', name: 'Kukatpally', area: 'Kukatpally', type: 'METRO', shortName: 'Kukatpally', latitude: null, longitude: null, isActive: true, sortOrder: 570 },
  { id: 'plc-miyapur', name: 'Miyapur', area: 'Miyapur', type: 'METRO', shortName: 'Miyapur', latitude: null, longitude: null, isActive: true, sortOrder: 580 },
  { id: 'plc-hitec-city', name: 'HITEC City', area: 'HITEC City', type: 'METRO', shortName: 'HITEC City', latitude: null, longitude: null, isActive: true, sortOrder: 590 },
  { id: 'plc-mehdipatnam', name: 'Mehdipatnam', area: 'Mehdipatnam', type: 'AREA', shortName: 'Mehdipatnam', latitude: null, longitude: null, isActive: true, sortOrder: 610 },
  { id: 'plc-gachibowli', name: 'Gachibowli', area: 'Gachibowli', type: 'AREA', shortName: 'Gachibowli', latitude: null, longitude: null, isActive: true, sortOrder: 620 },
  { id: 'plc-koti', name: 'Koti', area: 'Koti', type: 'AREA', shortName: 'Koti', latitude: null, longitude: null, isActive: true, sortOrder: 630 },
  { id: 'plc-charminar', name: 'Charminar', area: 'Old City', type: 'AREA', shortName: 'Charminar', latitude: null, longitude: null, isActive: true, sortOrder: 640 },
];

export const ALL_HYDERABAD_LOCATIONS: SeedHyderabadLocation[] = [
  ...HYDERABAD_COLLEGES,
  ...HYDERABAD_PLACES,
];

function csvCell(value: string): string {
  if (/[",\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function buildHyderabadCoordinatesCsv(
  rows: {
    name: string;
    area: string;
    type: string;
    latitude: number | null;
    longitude: number | null;
    isActive: boolean;
  }[] = ALL_HYDERABAD_LOCATIONS
): string {
  const header = 'name,area,type,latitude,longitude,is_active';
  const lines = rows.map((r) =>
    [
      csvCell(r.name),
      csvCell(r.area),
      csvCell(r.type),
      r.latitude === null ? '' : String(r.latitude),
      r.longitude === null ? '' : String(r.longitude),
      r.isActive ? 'true' : 'false',
    ].join(',')
  );
  return `${header}\n${lines.join('\n')}\n`;
}
