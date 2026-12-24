import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Download, ExternalLink, FileCheck, Megaphone, Pin, Plus, Trash2 } from 'lucide-react';
import { hrApi, type AnnouncementPayload, type HrDocumentPayload } from '../../api/hr.api';
import { adminApi } from '../../api/admin.api';
import {
  ANNOUNCEMENT_CATEGORIES,
  HR_DOCUMENT_TYPES,
  formatEnumLabel,
} from '../../constants/enums';
import { useAuth } from '../../context/authContextValue';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorAlert } from '../../components/ui/ErrorAlert';
import { FilterMenu } from '../../components/ui/FilterMenu';
import { FormField } from '../../components/ui/FormField';
import { Modal } from '../../components/ui/Modal';
import { PageHeader } from '../../components/ui/PageHeader';
import { Pagination } from '../../components/ui/Pagination';
import { SkeletonBlock, SkeletonTable } from '../../components/ui/Skeleton';
import { TabBar } from '../../components/ui/TabBar';
import { useToast } from '../../context/toastContextValue';
import { Toolbar } from '../../components/ui/Toolbar';
import type {
  AnnouncementCategory,
  AnnouncementResponse,
  HrDocumentResponse,
  HrDocumentType,
} from '../../types/erp';
import { formatDateTime, parseApiError } from '../../utils/format';
import { fetchAllPages } from '../../utils/pagination';

export function HrDeskPage() {
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const qc = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const canManageHr = hasPermission('HR_MANAGE');
  const canReadUsers = hasPermission('USER_READ');

  const [tab, setTab] = useState<'announcements' | 'my-docs' | 'all-docs'>('announcements');
  const [allDocsPage, setAllDocsPage] = useState(0);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 250);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [docTypeFilter, setDocTypeFilter] = useState('');
  const [verifiedFilter, setVerifiedFilter] = useState('');

  const [docUploadMode, setDocUploadMode] = useState<'file' | 'url'>('file');
  const [docFile, setDocFile] = useState<File | null>(null);

  const [annOpen, setAnnOpen] = useState(
    () => canManageHr && searchParams.get('action') === 'announce',
  );
  const [annFieldErrors, setAnnFieldErrors] = useState<Record<string, string>>({});

  const closeAnnModal = () => {
    setAnnOpen(false);
    if (searchParams.has('action')) setSearchParams({}, { replace: true });
  };
  const [annForm, setAnnForm] = useState<AnnouncementPayload>({
    title: '',
    category: 'GENERAL',
    content: '',
    pinned: false,
  });

  const [docOpen, setDocOpen] = useState(false);
  const [docFieldErrors, setDocFieldErrors] = useState<Record<string, string>>({});
  const [docForm, setDocForm] = useState<HrDocumentPayload>({
    docType: 'ID_PROOF',
    title: '',
    documentUrl: '',
    referenceCode: '',
    notes: '',
  });

  const [deleteAnnTarget, setDeleteAnnTarget] = useState<AnnouncementResponse | null>(null);
  const [deleteDocTarget, setDeleteDocTarget] = useState<HrDocumentResponse | null>(null);
  const [verifyDocTarget, setVerifyDocTarget] = useState<HrDocumentResponse | null>(null);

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
    queryKey: [
      'hr',
      'documents',
      'all',
      {
        page: allDocsPage,
        docType: docTypeFilter,
        verified: verifiedFilter,
        search: debouncedSearch,
      },
    ],
    queryFn: () =>
      hrApi.listAllDocuments({
        docType: (docTypeFilter as HrDocumentType) || undefined,
        verified:
          verifiedFilter === 'VERIFIED' ? true : verifiedFilter === 'PENDING' ? false : undefined,
        search: debouncedSearch.trim() || undefined,
        page: allDocsPage,
        size: 30,
      }),
    enabled: tab === 'all-docs' && canManageHr,
    placeholderData: keepPreviousData,
  });

  const usersQuery = useQuery({
    queryKey: ['users', 'all-options'],
    queryFn: () => fetchAllPages((p, s) => adminApi.listUsers({ page: p, size: s })),
    enabled: docOpen && canManageHr && canReadUsers,
  });

  const createAnnMutation = useMutation({
    mutationFn: hrApi.createAnnouncement,
    onSuccess: () => {
      showToast('Announcement published', 'success');
      qc.invalidateQueries({ queryKey: ['hr', 'announcements'] });
      setAnnFieldErrors({});
      closeAnnModal();
    },
    onError: (err) => {
      const parsed = parseApiError(err);
      if (parsed.fieldErrors) setAnnFieldErrors(parsed.fieldErrors);
      showToast(parsed.message, 'error');
    },
  });

  const deleteAnnMutation = useMutation({
    mutationFn: hrApi.deleteAnnouncement,
    onSuccess: () => {
      showToast('Announcement removed', 'success');
      qc.invalidateQueries({ queryKey: ['hr', 'announcements'] });
      setDeleteAnnTarget(null);
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const addDocMutation = useMutation({
    mutationFn: async () => {
      if (docUploadMode === 'file') {
        if (!docFile) throw new Error('Please choose a file to upload.');
        return hrApi.uploadDocument({
          file: docFile,
          userId: docForm.userId,
          docType: docForm.docType,
          title: docForm.title.trim(),
          referenceCode: docForm.referenceCode?.trim() || undefined,
          notes: docForm.notes?.trim() || undefined,
        });
      }
      return hrApi.addDocument({
        ...docForm,
        title: docForm.title.trim(),
        documentUrl: docForm.documentUrl?.trim() || undefined,
        referenceCode: docForm.referenceCode?.trim() || undefined,
        notes: docForm.notes?.trim() || undefined,
      });
    },
    onSuccess: () => {
      showToast('Document saved', 'success');
      qc.invalidateQueries({ queryKey: ['hr', 'documents'] });
      setDocFieldErrors({});
      setDocFile(null);
      setDocOpen(false);
    },
    onError: (err) => {
      const parsed = parseApiError(err);
      if (parsed.fieldErrors) setDocFieldErrors(parsed.fieldErrors);
      showToast(parsed.message, 'error');
    },
  });

  const verifyDocMutation = useMutation({
    mutationFn: hrApi.verifyDocument,
    onSuccess: () => {
      showToast('Document verified', 'success');
      qc.invalidateQueries({ queryKey: ['hr', 'documents'] });
      setVerifyDocTarget(null);
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const deleteDocMutation = useMutation({
    mutationFn: hrApi.deleteDocument,
    onSuccess: () => {
      showToast('Document removed', 'success');
      qc.invalidateQueries({ queryKey: ['hr', 'documents'] });
      setDeleteDocTarget(null);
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
  const filteredDocs =
    tab === 'all-docs'
      ? docsList
      : docsList.filter((d) => {
          if (docTypeFilter && d.docType !== docTypeFilter) return false;
          if (verifiedFilter === 'VERIFIED' && !d.verified) return false;
          if (verifiedFilter === 'PENDING' && d.verified) return false;
          if (debouncedSearch.trim()) {
            const q = debouncedSearch.trim().toLowerCase();
            const hay =
              `${d.title} ${d.employeeCode} ${d.employeeName} ${d.referenceCode || ''}`.toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        });

  const docsQuery = tab === 'my-docs' ? myDocsQuery : allDocsQuery;

  return (
    <div className="space-y-5">
      <PageHeader
        title="HR Desk & Documents"
        subtitle="Company announcements, HR policies, and onboarding/KYC document verification."
        actions={
          <>
            {tab === 'announcements' && canManageHr && (
              <Button
                onClick={() => {
                  setAnnFieldErrors({});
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
                  setDocFieldErrors({});
                  setDocFile(null);
                  setDocUploadMode('file');
                  setDocForm({
                    docType: 'ID_PROOF',
                    title: '',
                    documentUrl: '',
                    referenceCode: '',
                    notes: '',
                  });
                  setDocOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                Add Document
              </Button>
            )}
          </>
        }
      />

      <TabBar
        tabs={[
          { key: 'announcements', label: 'Announcements & Policies' },
          { key: 'my-docs', label: 'My Documents' },
          { key: 'all-docs', label: 'Employee Verification Queue', visible: canManageHr },
        ]}
        activeTab={tab}
        onChange={(nextTab) => {
          setTab(nextTab);
          setAllDocsPage(0);
        }}
      />

      <Toolbar
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          if (tab === 'all-docs') setAllDocsPage(0);
        }}
        searchPlaceholder={
          tab === 'announcements'
            ? 'Search announcements...'
            : 'Search document title, employee, ref...'
        }
        rightSlot={
          tab === 'announcements' ? (
            <FilterMenu
              fields={[
                {
                  key: 'category',
                  label: 'Category',
                  options: ANNOUNCEMENT_CATEGORIES.map((c) => ({ value: c, label: c })),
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
                  options: HR_DOCUMENT_TYPES.map((t) => ({ value: t, label: formatEnumLabel(t) })),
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
                if (tab === 'all-docs') setAllDocsPage(0);
              }}
            />
          )
        }
      />

      {tab === 'announcements' &&
        (annQuery.isError ? (
          <ErrorAlert
            error={annQuery.error}
            title="Failed to load announcements"
            onRetry={() => annQuery.refetch()}
          />
        ) : (
          <div className="space-y-3">
            {annQuery.isLoading ? (
              <div className="space-y-3">
                <SkeletonBlock className="h-28 w-full" />
                <SkeletonBlock className="h-28 w-full" />
              </div>
            ) : filteredAnnouncements.length === 0 ? (
              <div className="surface-card">
                <EmptyState message="No announcements posted yet." />
              </div>
            ) : (
              filteredAnnouncements.map((a) => (
                <div
                  key={a.id}
                  className={`surface-card p-5 ${
                    a.pinned
                      ? 'border-brand-300 ring-1 ring-brand-100 dark:border-brand-700 dark:ring-brand-900/50'
                      : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        {a.pinned && <Pin className="h-4 w-4 text-brand-600 dark:text-brand-400" />}
                        <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                          {a.title}
                        </h3>
                        <Badge value={a.category} />
                      </div>
                      <p className="mt-2 whitespace-pre-line text-sm text-slate-700 dark:text-slate-300">
                        {a.content}
                      </p>
                      <div className="mt-3 text-xs text-slate-400 dark:text-slate-500">
                        Posted by {a.createdBy} • {formatDateTime(a.createdAt)}
                      </div>
                    </div>
                    {canManageHr && (
                      <Button
                        variant="ghost"
                        size="sm"
                        title="Delete announcement"
                        aria-label={`Delete announcement ${a.title}`}
                        disabled={deleteAnnMutation.isPending}
                        className="text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/60"
                        onClick={() => setDeleteAnnTarget(a)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        ))}

      {tab !== 'announcements' &&
        (docsQuery.isError ? (
          <ErrorAlert
            error={docsQuery.error}
            title="Failed to load HR documents"
            onRetry={() => docsQuery.refetch()}
          />
        ) : (
          <div className="surface-card overflow-hidden">
            {docsQuery.isLoading ? (
              <SkeletonTable rows={6} columns={tab === 'all-docs' ? 6 : 5} />
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="table-head">
                      <tr>
                        <th className="px-4 py-3">Document</th>
                        {tab === 'all-docs' && <th className="px-4 py-3">Employee</th>}
                        <th className="px-4 py-3">Type</th>
                        <th className="px-4 py-3">Ref / Link</th>
                        <th className="px-4 py-3">Verification</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="table-divide">
                      {filteredDocs.length === 0 ? (
                        <tr>
                          <td colSpan={tab === 'all-docs' ? 6 : 5}>
                            <EmptyState message="No documents found." />
                          </td>
                        </tr>
                      ) : (
                        filteredDocs.map((d) => (
                          <tr key={d.id} className="table-row-hover">
                            <td className="px-4 py-3">
                              <div className="font-semibold text-slate-900 dark:text-slate-100">
                                {d.title}
                              </div>
                              {d.notes && (
                                <div className="text-xs text-slate-500 dark:text-slate-400">
                                  {d.notes}
                                </div>
                              )}
                            </td>
                            {tab === 'all-docs' && (
                              <td className="px-4 py-3">
                                <div className="font-semibold text-slate-900 dark:text-slate-100">
                                  {d.employeeName}
                                </div>
                                <div className="text-xs text-slate-500 dark:text-slate-400">
                                  {d.employeeCode}
                                </div>
                              </td>
                            )}
                            <td className="px-4 py-3 text-xs font-semibold text-slate-700 dark:text-slate-300">
                              {formatEnumLabel(d.docType)}
                            </td>
                            <td className="px-4 py-3 text-xs">
                              {d.referenceCode && (
                                <div className="font-mono text-slate-700 dark:text-slate-300">
                                  {d.referenceCode}
                                </div>
                              )}
                              {d.hasFile ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void hrApi
                                      .downloadDocumentFile(d.id, d.fileName || d.title)
                                      .catch((err) => showToast(parseApiError(err).message, 'error'))
                                  }
                                  className="inline-flex items-center gap-1 font-medium text-brand-700 hover:underline"
                                >
                                  <Download className="h-3.5 w-3.5" />
                                  {d.fileName || 'Download File'}
                                </button>
                              ) : d.documentUrl ? (
                                <a
                                  href={d.documentUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 font-medium text-brand-600 hover:underline dark:text-brand-400"
                                >
                                  View Link <ExternalLink className="h-3 w-3" />
                                </a>
                              ) : null}
                            </td>
                            <td className="px-4 py-3">
                              {d.verified ? (
                                <div>
                                  <Badge value="APPROVED" />
                                  <div className="mt-0.5 text-[11px] text-slate-400 dark:text-slate-500">
                                    by {d.verifiedBy}
                                  </div>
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
                                    disabled={
                                      verifyDocMutation.isPending || deleteDocMutation.isPending
                                    }
                                    className="text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/60"
                                    title="Verify Document"
                                    aria-label={`Verify document ${d.title}`}
                                    onClick={() => setVerifyDocTarget(d)}
                                  >
                                    <CheckCircle2 className="h-4 w-4" />
                                  </Button>
                                )}
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  title="Delete document"
                                  aria-label={`Delete document ${d.title}`}
                                  disabled={
                                    verifyDocMutation.isPending || deleteDocMutation.isPending
                                  }
                                  className="text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/60"
                                  onClick={() => setDeleteDocTarget(d)}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
                {tab === 'all-docs' && (
                  <Pagination page={allDocsQuery.data?.page} onPageChange={setAllDocsPage} />
                )}
              </>
            )}
          </div>
        ))}

      <Modal open={annOpen} onClose={closeAnnModal} title="Publish Announcement / Policy">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setAnnFieldErrors({});
            createAnnMutation.mutate({
              ...annForm,
              title: annForm.title.trim(),
              content: annForm.content.trim(),
            });
          }}
          className="space-y-4"
        >
          <FormField label="Title" required error={annFieldErrors.title}>
            <input
              required
              maxLength={150}
              value={annForm.title}
              onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
              className="input-field"
            />
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Category" error={annFieldErrors.category}>
              <select
                value={annForm.category || 'GENERAL'}
                onChange={(e) =>
                  setAnnForm({ ...annForm, category: e.target.value as AnnouncementCategory })
                }
                className="input-field"
              >
                {ANNOUNCEMENT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </FormField>
            <div className="flex items-end pb-2">
              <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={!!annForm.pinned}
                  onChange={(e) => setAnnForm({ ...annForm, pinned: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500 dark:border-slate-700"
                />
                Pin to top
              </label>
            </div>
          </div>
          <FormField label="Content" required error={annFieldErrors.content}>
            <textarea
              required
              rows={4}
              maxLength={2000}
              value={annForm.content}
              onChange={(e) => setAnnForm({ ...annForm, content: e.target.value })}
              className="input-field"
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={closeAnnModal}>
              Cancel
            </Button>
            <Button type="submit" disabled={createAnnMutation.isPending}>
              {createAnnMutation.isPending ? 'Publishing...' : 'Publish'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal open={docOpen} onClose={() => setDocOpen(false)} title="Add / Upload HR Document">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setDocFieldErrors({});
            addDocMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setDocUploadMode('file')}
              className={`rounded-md px-3 py-1 transition ${
                docUploadMode === 'file' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Upload File (Max 10MB)
            </button>
            <button
              type="button"
              onClick={() => setDocUploadMode('url')}
              className={`rounded-md px-3 py-1 transition ${
                docUploadMode === 'url' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              External Link
            </button>
          </div>
          {canManageHr && canReadUsers && (
            <FormField label="Employee (leave blank for self)" error={docFieldErrors.userId}>
              <select
                value={docForm.userId || ''}
                onChange={(e) =>
                  setDocForm({
                    ...docForm,
                    userId: e.target.value ? Number(e.target.value) : undefined,
                  })
                }
                className="input-field"
              >
                <option value="">Myself</option>
                {usersQuery.data
                  ?.filter((u) => u.active)
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.employeeCode} — {u.fullName}
                    </option>
                  ))}
              </select>
            </FormField>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Document Type" required error={docFieldErrors.docType}>
              <select
                value={docForm.docType}
                onChange={(e) =>
                  setDocForm({ ...docForm, docType: e.target.value as HrDocumentType })
                }
                className="input-field"
              >
                {HR_DOCUMENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {formatEnumLabel(t)}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Reference / ID Number" error={docFieldErrors.referenceCode}>
              <input
                maxLength={80}
                value={docForm.referenceCode || ''}
                onChange={(e) => setDocForm({ ...docForm, referenceCode: e.target.value })}
                className="input-field"
              />
            </FormField>
          </div>
          <FormField label="Title" required error={docFieldErrors.title}>
            <input
              required
              maxLength={150}
              value={docForm.title}
              onChange={(e) => setDocForm({ ...docForm, title: e.target.value })}
              placeholder="Offer Letter / Aadhaar / PAN"
              className="input-field"
            />
          </FormField>
          {docUploadMode === 'file' ? (
            <FormField label="Document File" required error={docFieldErrors.file}>
              <input
                type="file"
                required
                onChange={(e) => {
                  const f = e.target.files?.[0] ?? null;
                  setDocFile(f);
                  if (f && !docForm.title.trim()) {
                    setDocForm((prev) => ({ ...prev, title: f.name }));
                  }
                }}
                className="input-field py-1.5 text-xs"
              />
            </FormField>
          ) : (
            <FormField label="Document URL (Drive / Cloud Link)" error={docFieldErrors.documentUrl}>
              <input
                type="url"
                maxLength={500}
                value={docForm.documentUrl || ''}
                onChange={(e) => setDocForm({ ...docForm, documentUrl: e.target.value })}
                placeholder="https://..."
                className="input-field"
              />
            </FormField>
          )}
          <FormField label="Notes" error={docFieldErrors.notes}>
            <input
              maxLength={300}
              value={docForm.notes || ''}
              onChange={(e) => setDocForm({ ...docForm, notes: e.target.value })}
              className="input-field"
            />
          </FormField>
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

      <ConfirmDialog
        open={!!deleteAnnTarget}
        onClose={() => setDeleteAnnTarget(null)}
        onConfirm={() => deleteAnnTarget && deleteAnnMutation.mutate(deleteAnnTarget.id)}
        title="Delete Announcement"
        message={`Remove announcement "${deleteAnnTarget?.title || ''}"?`}
        confirmLabel="Remove Announcement"
        loading={deleteAnnMutation.isPending}
      />

      <ConfirmDialog
        open={!!deleteDocTarget}
        onClose={() => setDeleteDocTarget(null)}
        onConfirm={() => deleteDocTarget && deleteDocMutation.mutate(deleteDocTarget.id)}
        title="Delete HR Document"
        message={`Remove document "${deleteDocTarget?.title || ''}"?`}
        confirmLabel="Remove Document"
        loading={deleteDocMutation.isPending}
      />

      <ConfirmDialog
        open={!!verifyDocTarget}
        onClose={() => setVerifyDocTarget(null)}
        onConfirm={() => verifyDocTarget && verifyDocMutation.mutate(verifyDocTarget.id)}
        title="Verify HR Document"
        message={`Verify document "${verifyDocTarget?.title || ''}" for ${verifyDocTarget?.employeeName || ''}?`}
        confirmLabel="Verify Document"
        variant="primary"
        loading={verifyDocMutation.isPending}
      />
    </div>
  );
}
