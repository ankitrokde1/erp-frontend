import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, ExternalLink, FileCheck, Megaphone, Pin, Plus, Search, Trash2 } from 'lucide-react';
import { hrApi, type AnnouncementPayload, type HrDocumentPayload } from '../../api/hr.api';
import { adminApi } from '../../api/admin.api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../components/ui/Toast';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { FilterMenu } from '../../components/ui/FilterMenu';
import { Modal } from '../../components/ui/Modal';
import { Spinner } from '../../components/ui/Spinner';
import type { AnnouncementCategory, HrDocumentType } from '../../types/erp';
import { formatDateTime, parseApiError } from '../../utils/format';

const CATEGORIES: AnnouncementCategory[] = ['GENERAL', 'POLICY', 'EVENT', 'URGENT'];
const DOC_TYPES: HrDocumentType[] = [
  'OFFER_LETTER',
  'ID_PROOF',
  'PAN_CARD',
  'EXPERIENCE_LETTER',
  'ONBOARDING_DOC',
  'OTHER',
];

export function HrDeskPage() {
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const qc = useQueryClient();

  const canManageHr = hasPermission('HR_MANAGE');
  const canReadUsers = hasPermission('USER_READ');

  const [tab, setTab] = useState<'announcements' | 'my-docs' | 'all-docs'>('announcements');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [docTypeFilter, setDocTypeFilter] = useState('');
  const [verifiedFilter, setVerifiedFilter] = useState('');

  const [annOpen, setAnnOpen] = useState(false);
  const [annForm, setAnnForm] = useState<AnnouncementPayload>({
    title: '',
    category: 'GENERAL',
    content: '',
    pinned: false,
  });

  const [docOpen, setDocOpen] = useState(false);
  const [docForm, setDocForm] = useState<HrDocumentPayload>({
    docType: 'ID_PROOF',
    title: '',
    documentUrl: '',
    referenceCode: '',
    notes: '',
  });

  const annQuery = useQuery({
    queryKey: ['hr', 'announcements'],
    queryFn: hrApi.listAnnouncements,
  });

  const myDocsQuery = useQuery({
    queryKey: ['hr', 'documents', 'my'],
    queryFn: hrApi.listMyDocuments,
    enabled: tab === 'my-docs',
  });

  const allDocsQuery = useQuery({
    queryKey: ['hr', 'documents', 'all'],
    queryFn: () => hrApi.listAllDocuments({ page: 0, size: 50 }),
    enabled: tab === 'all-docs' && canManageHr,
  });

  const usersQuery = useQuery({
    queryKey: ['users', 'for-hr-docs'],
    queryFn: () => adminApi.listUsers({ page: 0, size: 100 }),
    enabled: docOpen && canManageHr && canReadUsers,
  });

  const createAnnMutation = useMutation({
    mutationFn: hrApi.createAnnouncement,
    onSuccess: () => {
      showToast('Announcement published', 'success');
      qc.invalidateQueries({ queryKey: ['hr', 'announcements'] });
      setAnnOpen(false);
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const deleteAnnMutation = useMutation({
    mutationFn: hrApi.deleteAnnouncement,
    onSuccess: () => {
      showToast('Announcement removed', 'success');
      qc.invalidateQueries({ queryKey: ['hr', 'announcements'] });
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const addDocMutation = useMutation({
    mutationFn: hrApi.addDocument,
    onSuccess: () => {
      showToast('Document saved', 'success');
      qc.invalidateQueries({ queryKey: ['hr', 'documents'] });
      setDocOpen(false);
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const verifyDocMutation = useMutation({
    mutationFn: hrApi.verifyDocument,
    onSuccess: () => {
      showToast('Document verified', 'success');
      qc.invalidateQueries({ queryKey: ['hr', 'documents'] });
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const deleteDocMutation = useMutation({
    mutationFn: hrApi.deleteDocument,
    onSuccess: () => {
      showToast('Document removed', 'success');
      qc.invalidateQueries({ queryKey: ['hr', 'documents'] });
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const filteredAnnouncements = (annQuery.data || []).filter((a) => {
    if (categoryFilter && a.category !== categoryFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      if (!`${a.title} ${a.content}`.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  const docsList = tab === 'my-docs' ? myDocsQuery.data || [] : allDocsQuery.data?.content || [];
  const filteredDocs = docsList.filter((d) => {
    if (docTypeFilter && d.docType !== docTypeFilter) return false;
    if (verifiedFilter === 'VERIFIED' && !d.verified) return false;
    if (verifiedFilter === 'PENDING' && d.verified) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const hay = `${d.title} ${d.employeeCode} ${d.employeeName} ${d.referenceCode || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">HR Desk & Documents</h1>
          <p className="text-sm text-slate-500">Company announcements, HR policies, and onboarding/KYC document verification.</p>
        </div>
        <div className="flex gap-2">
          {tab === 'announcements' && canManageHr && (
            <Button
              onClick={() => {
                setAnnForm({ title: '', category: 'GENERAL', content: '', pinned: false });
                setAnnOpen(true);
              }}
            >
              <Megaphone className="h-4 w-4" />
              Publish Notice
            </Button>
          )}
          {tab !== 'announcements' && (
            <Button
              onClick={() => {
                setDocForm({ docType: 'ID_PROOF', title: '', documentUrl: '', referenceCode: '', notes: '' });
                setDocOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Add Document
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <button
          type="button"
          onClick={() => setTab('announcements')}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
            tab === 'announcements' ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Announcements & Policies
        </button>
        <button
          type="button"
          onClick={() => setTab('my-docs')}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
            tab === 'my-docs' ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          My Documents
        </button>
        {canManageHr && (
          <button
            type="button"
            onClick={() => setTab('all-docs')}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === 'all-docs' ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Employee Verification Queue
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder={tab === 'announcements' ? 'Search announcements...' : 'Search document title, employee, ref...'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input-field pl-9"
          />
        </div>
        {tab === 'announcements' ? (
          <FilterMenu
            fields={[
              {
                key: 'category',
                label: 'Category',
                options: CATEGORIES.map((c) => ({ value: c, label: c })),
              },
            ]}
            values={{ ...(categoryFilter ? { category: categoryFilter } : {}) }}
            onApply={(next) => setCategoryFilter(next.category || '')}
          />
        ) : (
          <FilterMenu
            fields={[
              {
                key: 'docType',
                label: 'Doc Type',
                options: DOC_TYPES.map((t) => ({ value: t, label: t.replace(/_/g, ' ') })),
              },
              {
                key: 'verified',
                label: 'Verification',
                options: [
                  { value: 'VERIFIED', label: 'Verified' },
                  { value: 'PENDING', label: 'Pending' },
                ],
              },
            ]}
            values={{
              ...(docTypeFilter ? { docType: docTypeFilter } : {}),
              ...(verifiedFilter ? { verified: verifiedFilter } : {}),
            }}
            onApply={(next) => {
              setDocTypeFilter(next.docType || '');
              setVerifiedFilter(next.verified || '');
            }}
          />
        )}
      </div>

      {tab === 'announcements' && (
        <div className="space-y-3">
          {annQuery.isLoading ? (
            <Spinner />
          ) : filteredAnnouncements.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              No announcements posted yet.
            </div>
          ) : (
            filteredAnnouncements.map((a) => (
              <div
                key={a.id}
                className={`rounded-2xl border bg-white p-5 shadow-sm ${
                  a.pinned ? 'border-brand-300 ring-1 ring-brand-100' : 'border-slate-200'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      {a.pinned && <Pin className="h-4 w-4 text-brand-600" />}
                      <h3 className="text-base font-bold text-slate-900">{a.title}</h3>
                      <Badge value={a.category} />
                    </div>
                    <p className="mt-2 whitespace-pre-line text-sm text-slate-700">{a.content}</p>
                    <div className="mt-3 text-xs text-slate-400">
                      Posted by {a.createdBy} • {formatDateTime(a.createdAt)}
                    </div>
                  </div>
                  {canManageHr && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-rose-600 hover:bg-rose-50"
                      onClick={() => deleteAnnMutation.mutate(a.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab !== 'announcements' && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {(tab === 'my-docs' ? myDocsQuery.isLoading : allDocsQuery.isLoading) ? (
            <Spinner />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Document</th>
                    {tab === 'all-docs' && <th className="px-4 py-3">Employee</th>}
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Ref / Link</th>
                    <th className="px-4 py-3">Verification</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredDocs.map((d) => (
                    <tr key={d.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{d.title}</div>
                        {d.notes && <div className="text-xs text-slate-500">{d.notes}</div>}
                      </td>
                      {tab === 'all-docs' && (
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">{d.employeeName}</div>
                          <div className="text-xs text-slate-500">{d.employeeCode}</div>
                        </td>
                      )}
                      <td className="px-4 py-3 text-xs font-semibold text-slate-700">
                        {d.docType.replace(/_/g, ' ')}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {d.referenceCode && <div className="font-mono text-slate-700">{d.referenceCode}</div>}
                        {d.documentUrl && (
                          <a
                            href={d.documentUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-brand-600 hover:underline"
                          >
                            View Link <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {d.verified ? (
                          <div>
                            <Badge value="APPROVED" />
                            <div className="mt-0.5 text-[11px] text-slate-400">by {d.verifiedBy}</div>
                          </div>
                        ) : (
                          <Badge value="PENDING" />
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          {canManageHr && !d.verified && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-emerald-700 hover:bg-emerald-50"
                              title="Verify Document"
                              onClick={() => verifyDocMutation.mutate(d.id)}
                            >
                              <CheckCircle2 className="h-4 w-4" />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-rose-600 hover:bg-rose-50"
                            onClick={() => deleteDocMutation.mutate(d.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredDocs.length === 0 && (
                    <tr>
                      <td colSpan={tab === 'all-docs' ? 6 : 5} className="px-4 py-10 text-center text-slate-500">
                        No documents found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <Modal open={annOpen} onClose={() => setAnnOpen(false)} title="Publish Announcement / Policy">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createAnnMutation.mutate(annForm);
          }}
          className="space-y-4"
        >
          <div>
            <label className="label-text">Title *</label>
            <input
              required
              maxLength={150}
              value={annForm.title}
              onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
              className="input-field"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Category</label>
              <select
                value={annForm.category || 'GENERAL'}
                onChange={(e) => setAnnForm({ ...annForm, category: e.target.value as AnnouncementCategory })}
                className="input-field"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-end pb-2">
              <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={!!annForm.pinned}
                  onChange={(e) => setAnnForm({ ...annForm, pinned: e.target.checked })}
                />
                Pin to top
              </label>
            </div>
          </div>
          <div>
            <label className="label-text">Content *</label>
            <textarea
              required
              rows={4}
              maxLength={2000}
              value={annForm.content}
              onChange={(e) => setAnnForm({ ...annForm, content: e.target.value })}
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setAnnOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createAnnMutation.isPending}>
              {createAnnMutation.isPending ? 'Publishing...' : 'Publish'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal open={docOpen} onClose={() => setDocOpen(false)} title="Add HR Document">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addDocMutation.mutate({
              ...docForm,
              documentUrl: docForm.documentUrl || undefined,
              referenceCode: docForm.referenceCode || undefined,
              notes: docForm.notes || undefined,
            });
          }}
          className="space-y-4"
        >
          {canManageHr && canReadUsers && (
            <div>
              <label className="label-text">Employee (leave blank for self)</label>
              <select
                value={docForm.userId || ''}
                onChange={(e) =>
                  setDocForm({ ...docForm, userId: e.target.value ? Number(e.target.value) : undefined })
                }
                className="input-field"
              >
                <option value="">Myself</option>
                {usersQuery.data?.content
                  .filter((u) => u.active)
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.employeeCode} — {u.fullName}
                    </option>
                  ))}
              </select>
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Document Type *</label>
              <select
                value={docForm.docType}
                onChange={(e) => setDocForm({ ...docForm, docType: e.target.value as HrDocumentType })}
                className="input-field"
              >
                {DOC_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Reference / ID Number</label>
              <input
                maxLength={80}
                value={docForm.referenceCode || ''}
                onChange={(e) => setDocForm({ ...docForm, referenceCode: e.target.value })}
                className="input-field"
              />
            </div>
          </div>
          <div>
            <label className="label-text">Title *</label>
            <input
              required
              maxLength={150}
              value={docForm.title}
              onChange={(e) => setDocForm({ ...docForm, title: e.target.value })}
              placeholder="Offer Letter / Aadhaar / PAN"
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Document URL (Drive / Cloud Link)</label>
            <input
              type="url"
              maxLength={500}
              value={docForm.documentUrl || ''}
              onChange={(e) => setDocForm({ ...docForm, documentUrl: e.target.value })}
              placeholder="https://..."
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Notes</label>
            <input
              maxLength={300}
              value={docForm.notes || ''}
              onChange={(e) => setDocForm({ ...docForm, notes: e.target.value })}
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setDocOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={addDocMutation.isPending}>
              <FileCheck className="h-4 w-4" />
              {addDocMutation.isPending ? 'Saving...' : 'Save Document'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
