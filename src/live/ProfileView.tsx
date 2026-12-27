import React, { useCallback, useEffect, useState } from 'react';
import {
  Ban,
  Building2,
  Download,
  LogOut,
  MapPin,
  PhoneCall,
  Play,
  ShieldCheck,
  Upload,
  UserPlus,
} from 'lucide-react';
import { buildHyderabadCoordinatesCsv } from '../data/hyderabadSeed';
import { apiFetch, ApiError, getStoredToken } from './api';
import { locationTypeColor, locationTypeLabel } from './LocationPicker';
import type { AdminOverview, BlockedUser, LocationItem, User } from './types';
import { Badge, Button, Card, Chip, Input, useToast } from './ui';

export default function ProfileView({
  user,
  onLogout,
  onReplayIntro,
}: {
  user: User;
  onLogout: () => void;
  onReplayIntro: () => void;
}) {
  const { showToast } = useToast();
  const [blocks, setBlocks] = useState<BlockedUser[]>([]);
  const [adminData, setAdminData] = useState<AdminOverview | null>(null);
  const [adminTab, setAdminTab] = useState<'ids' | 'locations' | 'reports' | 'logs' | 'rolls' | 'users'>('ids');
  const [newRoll, setNewRoll] = useState('');
  const [newRollName, setNewRollName] = useState('');
  const [newRollEmail, setNewRollEmail] = useState('');
  const [newRollCollegeId, setNewRollCollegeId] = useState('col-ace');
  const [csvImportText, setCsvImportText] = useState('');
  const [importingCsv, setImportingCsv] = useState(false);
  const [importSummary, setImportSummary] = useState<{ message: string; errors: string[] } | null>(null);

  const load = useCallback(async () => {
    try {
      const b = await apiFetch<{ results: BlockedUser[] }>('/safety/blocks');
      setBlocks(b.results);
      if (user.isStaff) {
        const a = await apiFetch<AdminOverview>('/admin/overview');
        setAdminData(a);
      }
    } catch {
      // ignore
    }
  }, [user.isStaff]);

  useEffect(() => {
    load();
  }, [load]);

  const handleUnblock = async (userId: string) => {
    try {
      await apiFetch(`/safety/blocks/${userId}`, { method: 'DELETE' });
      showToast('Student unblocked.', 'success');
      load();
    } catch (err) {
      if (err instanceof ApiError) showToast(err.message, 'error');
    }
  };

  const handleReviewId = async (id: string, approve: boolean) => {
    try {
      const res = await apiFetch<{ message: string }>(`/admin/id-verifications/${id}/review`, {
        method: 'POST',
        body: { approve },
      });
      showToast(res.message, 'success');
      load();
    } catch (err) {
      if (err instanceof ApiError) showToast(err.message, 'error');
    }
  };

  const handleAddRoll = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ message: string }>('/admin/college-students', {
        method: 'POST',
        body: { rollNumber: newRoll, name: newRollName, officialEmail: newRollEmail, collegeId: newRollCollegeId },
      });
      setNewRoll('');
      setNewRollName('');
      setNewRollEmail('');
      showToast(res.message, 'success');
      load();
    } catch (err) {
      if (err instanceof ApiError) showToast(err.message, 'error');
    }
  };

  const handleSuspend = async (targetUserId: string) => {
    try {
      const res = await apiFetch<{ message: string }>(`/admin/users/${targetUserId}/suspend`, {
        method: 'POST',
        body: { reason: 'Suspended via Campus Admin Console' },
      });
      showToast(res.message, 'info');
      load();
    } catch (err) {
      if (err instanceof ApiError) showToast(err.message, 'error');
    }
  };

  const handleResolveReport = async (id: string, dismiss: boolean) => {
    try {
      const res = await apiFetch<{ message: string }>(`/admin/reports/${id}/resolve`, {
        method: 'POST',
        body: { dismiss },
      });
      showToast(res.message, 'success');
      load();
    } catch (err) {
      if (err instanceof ApiError) showToast(err.message, 'error');
    }
  };

  const handleDownloadLocationsCsv = async () => {
    try {
      const token = getStoredToken();
      const res = await fetch('/api/v1/admin/locations/coordinates.csv', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const text = res.ok
        ? await res.text()
        : buildHyderabadCoordinatesCsv(adminData?.locations || undefined);
      const blob = new Blob([text], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'hyderabad_locations_coordinates.csv';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('Downloaded Hyderabad coordinates CSV template.', 'success');
    } catch {
      showToast('Could not download CSV.', 'error');
    }
  };

  const handleCsvFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCsvImportText(reader.result);
      }
    };
    reader.readAsText(file);
  };

  const handleImportCsv = async () => {
    if (!csvImportText.trim()) {
      showToast('Upload or paste a CSV file first.', 'error');
      return;
    }
    setImportingCsv(true);
    setImportSummary(null);
    try {
      const res = await apiFetch<{
        message: string;
        updatedCount: number;
        skippedEmptyCount: number;
        errors: string[];
      }>('/admin/locations/import-coordinates', {
        method: 'POST',
        body: { csv: csvImportText },
      });
      setImportSummary({ message: res.message, errors: res.errors });
      showToast(res.message, res.errors.length > 0 ? 'info' : 'success');
      load();
    } catch (err) {
      if (err instanceof ApiError) showToast(err.message, 'error');
    } finally {
      setImportingCsv(false);
    }
  };

  const handleToggleLocationActive = async (loc: LocationItem) => {
    try {
      await apiFetch(`/admin/locations/${loc.id}`, {
        method: 'PATCH',
        body: { isActive: !loc.isActive },
      });
      showToast(`${loc.name} ${loc.isActive ? 'deactivated' : 'activated'}.`, 'info');
      load();
    } catch (err) {
      if (err instanceof ApiError) showToast(err.message, 'error');
    }
  };

  const colleges = (adminData?.locations || []).filter((l) => l.type === 'COLLEGE');

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card color="#FFC83D">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl font-extrabold text-[#111111]">{user.fullName}</h2>
              <p className="font-mono text-xs font-bold text-[#111111]">
                {user.rollNumber} · {user.gender}
              </p>
              <p className="mt-1 text-xs font-medium text-[#111111]">{user.email}</p>
              {user.college && (
                <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg border-2 border-[#111111] bg-white px-2.5 py-1 text-[11px] font-extrabold text-[#111111]">
                  <Building2 className="h-3.5 w-3.5" />
                  <span>{user.college.name}{user.college.area ? ` (${user.college.area})` : ''}</span>
                </div>
              )}
            </div>
            <Badge status={user.status} />
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={onReplayIntro}>
              <Play className="h-3.5 w-3.5" /> Replay pitch
            </Button>
            <Button size="sm" variant="danger" onClick={onLogout}>
              <LogOut className="h-3.5 w-3.5" /> Switch / Log out
            </Button>
          </div>
        </Card>

        <Card color="#FFFFFF" className="space-y-3">
          <div className="font-display text-base font-extrabold text-[#111111]">Safety &amp; Privacy</div>
          <a
            href="tel:112"
            className="neo-press flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-[2.5px] border-[#111111] bg-[#FF4D7D] text-sm font-bold text-[#111111] neo-shadow-sm"
          >
            <PhoneCall className="h-4 w-4" />
            Emergency? Call 112
          </a>
          <div className="pt-1">
            <div className="text-xs font-extrabold text-[#111111]">
              Blocked students ({blocks.length})
            </div>
            {blocks.length === 0 ? (
              <p className="mt-1 text-xs text-[#4A4842]">You haven&apos;t blocked anyone.</p>
            ) : (
              <div className="mt-2 space-y-2">
                {blocks.map((b) => (
                  <div key={b.id} className="flex items-center justify-between gap-2 rounded-xl border-2 border-[#111111] bg-[#FAF7F0] px-3 py-2">
                    <div>
                      <div className="text-xs font-bold text-[#111111]">{b.fullName}</div>
                      <div className="font-mono text-[10px] text-[#4A4842]">{b.rollNumber}</div>
                    </div>
                    <Button size="sm" variant="secondary" onClick={() => handleUnblock(b.userId)}>
                      Unblock
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Campus Admin Console (visible only to staff admin) */}
      {user.isStaff && adminData && (
        <Card color="#ECE7FF" className="space-y-4">
          <div className="flex items-center gap-2 font-display text-xl font-extrabold text-[#111111]">
            <ShieldCheck className="h-5 w-5" />
            <span>Campus Admin Console</span>
          </div>

          <div className="flex flex-wrap gap-2">
            <Chip label={`IDs (${adminData.idVerifications.filter((v) => v.status === 'PENDING').length})`} selected={adminTab === 'ids'} onClick={() => setAdminTab('ids')} />
            <Chip label={`Locations & CSV (${adminData.locations.length})`} selected={adminTab === 'locations'} onClick={() => setAdminTab('locations')} />
            <Chip label={`Reports (${adminData.reports.length})`} selected={adminTab === 'reports'} onClick={() => setAdminTab('reports')} />
            <Chip label={`Late Logs (${adminData.cancellationLogs.length})`} selected={adminTab === 'logs'} onClick={() => setAdminTab('logs')} />
            <Chip label={`Roll List (${adminData.collegeStudents.length})`} selected={adminTab === 'rolls'} onClick={() => setAdminTab('rolls')} />
            <Chip label={`Users (${adminData.users.length})`} selected={adminTab === 'users'} onClick={() => setAdminTab('users')} />
          </div>

          {adminTab === 'ids' && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {adminData.idVerifications.map((v) => (
                <Card key={v.id} color="#FFFFFF" className="p-3.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-sm font-extrabold text-[#111111]">{v.userName}</div>
                      <div className="font-mono text-[11px] text-[#4A4842]">{v.rollNumber} · {v.email}</div>
                    </div>
                    <Badge status={v.status} />
                  </div>
                  {v.imageDataUrl ? (
                    <img src={v.imageDataUrl} alt={`ID card for ${v.userName}`} className="mt-3 w-full rounded-xl border-2 border-[#111111]" />
                  ) : (
                    <div className="mt-3 rounded-xl border-2 border-dashed border-[#111111] bg-[#FAF7F0] p-3 text-xs font-bold text-[#4A4842]">
                      Image bytes deleted after review for privacy.
                    </div>
                  )}
                  {v.status === 'PENDING' && (
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <Button size="sm" variant="green" onClick={() => handleReviewId(v.id, true)}>Approve &amp; purge</Button>
                      <Button size="sm" variant="danger" onClick={() => handleReviewId(v.id, false)}>Reject &amp; purge</Button>
                    </div>
                  )}
                </Card>
              ))}
            </div>
          )}

          {adminTab === 'locations' && (
            <div className="space-y-4">
              <Card color="#FFF2C6" className="space-y-3 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-1.5 font-display text-base font-extrabold text-[#111111]">
                      <MapPin className="h-4 w-4" />
                      <span>Hyderabad coordinates CSV (not guessed)</span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#4A4842]">
                      Download the CSV with empty latitude/longitude columns, fill exact coordinates from a map, and import them here.
                    </p>
                  </div>
                  <Button size="sm" onClick={handleDownloadLocationsCsv}>
                    <Download className="h-4 w-4" />
                    Download CSV template
                  </Button>
                </div>

                <div className="space-y-2 border-t-2 border-[#111111]/15 pt-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="neo-press inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-xl border-2 border-[#111111] bg-white px-3 text-xs font-bold text-[#111111]">
                      <Upload className="h-3.5 w-3.5" />
                      <span>Choose filled CSV file</span>
                      <input type="file" accept=".csv,text/csv" onChange={handleCsvFileUpload} className="hidden" />
                    </label>
                    <Button size="sm" variant="green" loading={importingCsv} onClick={handleImportCsv}>
                      Import coordinates
                    </Button>
                  </div>
                  <textarea
                    value={csvImportText}
                    onChange={(e) => setCsvImportText(e.target.value)}
                    rows={4}
                    placeholder={'name,area,type,latitude,longitude,is_active\nACE Engineering College,Ghatkesar,COLLEGE,,,true'}
                    className="w-full rounded-xl border-2 border-[#111111] bg-white p-2.5 font-mono text-[11px] text-[#111111]"
                  />
                  {importSummary && (
                    <div className="rounded-xl border-2 border-[#111111] bg-white p-2.5 text-xs font-bold text-[#111111]">
                      <div>{importSummary.message}</div>
                      {importSummary.errors.length > 0 && (
                        <ul className="mt-1 space-y-0.5 text-[11px] text-[#C81E4B]">
                          {importSummary.errors.map((err, idx) => (
                            <li key={idx}>• {err}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
              </Card>

              <div className="overflow-x-auto rounded-2xl border-[2.5px] border-[#111111] bg-white">
                <table className="w-full min-w-[640px] text-left text-xs">
                  <thead className="border-b-2 border-[#111111] bg-[#FAF7F0] font-mono text-[11px] uppercase">
                    <tr>
                      <th className="px-3 py-2">Name</th>
                      <th className="px-3 py-2">Area</th>
                      <th className="px-3 py-2">Type</th>
                      <th className="px-3 py-2">Lat / Lng</th>
                      <th className="px-3 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#111111]/10">
                    {adminData.locations.map((loc) => (
                      <tr key={loc.id}>
                        <td className="px-3 py-2 font-bold text-[#111111]">{loc.name}</td>
                        <td className="px-3 py-2 text-[#4A4842]">{loc.area || '—'}</td>
                        <td className="px-3 py-2">
                          <span
                            style={{ backgroundColor: locationTypeColor(loc.type) }}
                            className="rounded-md border border-[#111111] px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase"
                          >
                            {locationTypeLabel(loc.type)}
                          </span>
                        </td>
                        <td className="px-3 py-2 font-mono text-[11px] text-[#4A4842]">
                          {loc.latitude !== null && loc.longitude !== null
                            ? `${loc.latitude}, ${loc.longitude}`
                            : 'empty'}
                        </td>
                        <td className="px-3 py-2">
                          <button
                            type="button"
                            onClick={() => handleToggleLocationActive(loc)}
                            className={`rounded-lg border-2 border-[#111111] px-2.5 py-1 text-[10px] font-extrabold ${
                              loc.isActive ? 'bg-[#C9E265]' : 'bg-[#EFECE3]'
                            }`}
                          >
                            {loc.isActive ? 'Active' : 'Inactive'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {adminTab === 'reports' && (
            <div className="space-y-2.5">
              {adminData.reports.length === 0 ? (
                <p className="text-xs font-bold text-[#4A4842]">No reports submitted yet.</p>
              ) : (
                adminData.reports.map((r) => (
                  <Card key={r.id} color="#FFFFFF" className="p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-sm font-extrabold text-[#111111]">
                        {r.reporterName} reported {r.targetName} — {r.reason}
                      </div>
                      <Badge status={r.status} />
                    </div>
                    {r.details && <p className="mt-1 text-xs text-[#4A4842]">{r.details}</p>}
                    {r.status === 'OPEN' && (
                      <div className="mt-3 flex gap-2">
                        <Button size="sm" variant="green" onClick={() => handleResolveReport(r.id, false)}>Resolve</Button>
                        <Button size="sm" variant="secondary" onClick={() => handleResolveReport(r.id, true)}>Dismiss</Button>
                      </div>
                    )}
                  </Card>
                ))
              )}
            </div>
          )}

          {adminTab === 'logs' && (
            <div className="space-y-2">
              {adminData.cancellationLogs.length === 0 ? (
                <p className="text-xs font-bold text-[#4A4842]">No cancellations logged yet. Try cancelling a ride &lt;2h before departure.</p>
              ) : (
                adminData.cancellationLogs.map((c) => (
                  <div key={c.id} className="rounded-xl border-2 border-[#111111] bg-white p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-extrabold text-[#111111]">{c.actorName} ({c.hoursBeforeDeparture}h before departure)</div>
                      {c.isLate ? <Badge status="LATE" /> : <Badge status="CANCELLED" />}
                    </div>
                    <p className="mt-1 text-xs text-[#4A4842]">{c.reason || 'No reason needed (0 joiners)'}</p>
                  </div>
                ))
              )}
            </div>
          )}

          {adminTab === 'rolls' && (
            <div className="space-y-3">
              <form onSubmit={handleAddRoll} className="flex flex-wrap items-end gap-2">
                <div className="w-32"><Input label="Roll number" value={newRoll} onChange={(e) => setNewRoll(e.target.value)} placeholder="24CS120" required /></div>
                <div className="min-w-[150px] flex-1"><Input label="Student name" value={newRollName} onChange={(e) => setNewRollName(e.target.value)} placeholder="Full name" required /></div>
                <div className="min-w-[190px] flex-1"><Input label="Official email (any domain)" type="email" value={newRollEmail} onChange={(e) => setNewRollEmail(e.target.value)} placeholder="student@gmail.com" /></div>
                <div className="min-w-[180px]">
                  <label className="mb-1 block text-xs font-bold text-[#111111]">College</label>
                  <select
                    value={newRollCollegeId}
                    onChange={(e) => setNewRollCollegeId(e.target.value)}
                    className="min-h-[46px] w-full rounded-xl border-[2.5px] border-[#111111] bg-white px-2.5 text-xs font-bold"
                  >
                    {colleges.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <Button type="submit" size="sm"><UserPlus className="h-4 w-4" /> Add</Button>
              </form>
              <div className="flex flex-wrap gap-1.5">
                {adminData.collegeStudents.map((s) => (
                  <span key={s.id} className="rounded-full border-2 border-[#111111] bg-white px-2.5 py-1 font-mono text-[11px] font-bold">
                    {s.rollNumber} · {s.name}{s.officialEmail ? ` · ${s.officialEmail}` : ''}{s.collegeName ? ` (${s.collegeName})` : ''}
                  </span>
                ))}
              </div>
            </div>
          )}

          {adminTab === 'users' && (
            <div className="space-y-2">
              {adminData.users.map((u) => (
                <div key={u.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-[#111111] bg-white p-3">
                  <div>
                    <div className="text-sm font-extrabold text-[#111111]">
                      {u.fullName} ({u.rollNumber}){u.college ? ` · ${u.college.shortName}` : ''}
                    </div>
                    <div className="font-mono text-[11px] text-[#4A4842]">{u.email} · {u.gender}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge status={u.status} />
                    {!u.isStaff && u.status !== 'SUSPENDED' && (
                      <Button size="sm" variant="danger" onClick={() => handleSuspend(u.id)}>
                        <Ban className="h-3.5 w-3.5" /> Suspend
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
