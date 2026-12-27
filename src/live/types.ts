export type Gender = 'MALE' | 'FEMALE' | 'OTHER';
export type UserStatus = 'PENDING_OTP' | 'PENDING_ADMIN' | 'VERIFIED' | 'REJECTED' | 'SUSPENDED';
export type TripStatus = 'OPEN' | 'FULL' | 'COMPLETED' | 'CANCELLED' | 'EXPIRED';
export type GenderRule = 'ANY' | 'FEMALE_ONLY';
export type ReportReason = 'NO_SHOW' | 'LATE' | 'PAYMENT_REFUSAL' | 'ABUSE' | 'SHARED_ACCOUNT' | 'OTHER';
export type LocationType = 'COLLEGE' | 'RAILWAY' | 'BUS' | 'AIRPORT' | 'METRO' | 'AREA';

export interface LocationItem {
  id: string;
  name: string;
  area: string;
  type: LocationType;
  latitude: number | null;
  longitude: number | null;
  isActive: boolean;
  shortName: string;
  sortOrder: number;
}

export interface User {
  id: string;
  rollNumber: string;
  email: string;
  fullName: string;
  gender: Gender;
  collegeId: string;
  college: LocationItem | null;
  status: UserStatus;
  isStaff: boolean;
  verifiedAt: string | null;
  createdAt: string;
  activeTripsCount?: number;
  blockedCount?: number;
}

export interface Trip {
  id: string;
  creatorId: string;
  creatorName: string;
  collegeId: string;
  collegeName: string;
  fromLocation: LocationItem;
  toLocation: LocationItem;
  departureAt: string;
  departureIst: string;
  departureDateIst: string;
  totalSeats: number;
  availableSeats: number;
  totalFarePaise: number;
  perPersonIfFullPaise: number;
  currentSharePaise: number;
  luggageLimit: number;
  genderRule: GenderRule;
  status: TripStatus;
  notes: string;
  version: number;
  reconfirmDeadline: string | null;
  isMember: boolean;
  isInitiator: boolean;
  needsReconfirm: boolean;
  myPendingRequestId: string | null;
  createdAt: string;
}

export interface TripMember {
  userId: string;
  fullName: string;
  rollNumber: string;
  role: 'INITIATOR' | 'JOINER';
  needsReconfirm: boolean;
  phone?: string;
}

export interface JoinRequestItem {
  id: string;
  userId: string;
  userName: string;
  rollNumber: string;
  luggageCount: number;
  status: string;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  clientId: string;
  createdAt: string;
}

export interface FareShareItem {
  id: string;
  userId: string;
  userName: string;
  role: 'INITIATOR' | 'JOINER';
  amountPaise: number;
  isPaid: boolean;
  paidAt: string | null;
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  tripId: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface BlockedUser {
  id: string;
  userId: string;
  fullName: string;
  rollNumber: string;
  createdAt: string;
}

export interface MyTripsResponse {
  hosting: Trip[];
  joined: Trip[];
  pending: {
    requestId: string;
    tripId: string;
    luggageCount: number;
    status: string;
    trip: Trip;
  }[];
}

export interface AdminOverview {
  idVerifications: {
    id: string;
    userId: string;
    userName: string;
    rollNumber: string;
    email: string;
    imageDataUrl: string | null;
    fileName: string;
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
    reason: string;
    imageDeletedAt: string | null;
    createdAt: string;
  }[];
  reports: {
    id: string;
    reporterName: string;
    targetName: string;
    targetUserId: string;
    reason: ReportReason;
    details: string;
    status: string;
    createdAt: string;
  }[];
  cancellationLogs: {
    id: string;
    tripId: string;
    actorName: string;
    reason: string;
    isLate: boolean;
    membersCountAtCancel: number;
    hoursBeforeDeparture: number;
    createdAt: string;
  }[];
  auditLogs: {
    id: string;
    actorName: string;
    action: string;
    targetType: string;
    targetId: string;
    reason: string;
    createdAt: string;
  }[];
  collegeStudents: {
    id: string;
    rollNumber: string;
    name: string;
    officialEmail?: string;
    collegeId?: string;
    collegeName?: string;
  }[];
  locations: LocationItem[];
  users: User[];
}
