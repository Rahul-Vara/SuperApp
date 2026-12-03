import { useEffect, useState } from 'react';
import { FileUp, Palette, ShieldCheck, Trash2 } from 'lucide-react';
import { Badge, Button, Card, Input, NoticeBanner, ThemeToggle } from '@superapp/ui';
import { vendorApi } from '@/lib/api';
import {
  useRevokeVendorSessionMutation,
  useUpdateVendorProfileMutation,
  useUploadVendorDocumentMutation,
  useVendorCategoriesQuery,
  useVendorDocumentsQuery,
  useVendorProfileQuery,
  useVendorSessionsQuery,
} from '@/hooks/useVendorQueries';
import { useVendorStore } from '@/store/useVendorStore';

interface VendorProfilePayload {
  id?: string;
  businessName?: string;
  ownerName?: string;
  email?: string;
  city?: string;
  status?: string;
  isVerified?: boolean;
  category?: { slug?: string; name?: string };
  user?: { emailVerified?: boolean; phoneVerified?: boolean; phone?: string | null };
  businessProfiles?: Array<{
    gstin?: string | null;
    panMasked?: string | null;
    supportEmail?: string | null;
    supportPhone?: string | null;
  }>;
}

interface UploadedDocItem {
  id: string;
  documentType: string;
  originalFilename: string;
  scanStatus: string;
  verificationStatus: string;
  createdAt: string;
}

export function SettingsPage() {
  const { vendor, logout, setVendorProfile } = useVendorStore();
  const { data: profileRes, refetch: refetchProfile } = useVendorProfileQuery();
  const { data: categoriesRes } = useVendorCategoriesQuery();
  const { data: docsRes } = useVendorDocumentsQuery();
  const { data: sessionsRes } = useVendorSessionsQuery();

  const updateProfile = useUpdateVendorProfileMutation();
  const uploadDocument = useUploadVendorDocumentMutation();
  const revokeSession = useRevokeVendorSessionMutation();

  const profile = (profileRes?.data ?? {}) as VendorProfilePayload;
  const bp = profile.businessProfiles?.[0];
  const categories = Array.isArray(categoriesRes?.data) ? categoriesRes.data : [];
  const docs = Array.isArray(docsRes?.data) ? (docsRes.data as UploadedDocItem[]) : [];
  const sessions = Array.isArray(sessionsRes?.data) ? sessionsRes.data : [];

  const [businessName, setBusinessName] = useState(vendor.businessName);
  const [ownerName, setOwnerName] = useState(vendor.ownerName);
  const [city, setCity] = useState(vendor.city);
  const [categorySlug, setCategorySlug] = useState('grocery');
  const [gstNumber, setGstNumber] = useState('');
  const [panNumber, setPanNumber] = useState('');
  const [supportEmail, setSupportEmail] = useState('');
  const [supportPhone, setSupportPhone] = useState('');

  const [emailOtp, setEmailOtp] = useState('');
  const [phoneOtp, setPhoneOtp] = useState('');
  const [docType, setDocType] = useState<'BUSINESS_LICENSE' | 'GST_CERTIFICATE' | 'IDENTITY_KYC'>(
    'BUSINESS_LICENSE',
  );
  const [docFile, setDocFile] = useState<File | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null,
  );

  useEffect(() => {
    if (profileRes?.data) {
      setBusinessName(profile.businessName ?? '');
      setOwnerName(profile.ownerName ?? '');
      setCity(profile.city ?? '');
      if (profile.category?.slug) setCategorySlug(profile.category.slug);
      setGstNumber(bp?.gstin ?? '');
      setSupportEmail(bp?.supportEmail ?? profile.email ?? '');
      setSupportPhone(bp?.supportPhone ?? profile.user?.phone ?? '');
    }
  }, [profileRes, profile, bp]);

  const handleSaveBusinessProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await updateProfile.mutateAsync({
        businessName: businessName.trim(),
        ownerName: ownerName.trim(),
        city: city.trim(),
        categorySlug,
        gstNumber: gstNumber.trim() || undefined,
        panNumber: panNumber.trim() || undefined,
        supportEmail: supportEmail.trim() || undefined,
        supportPhone: supportPhone.trim() || undefined,
      });
      setVendorProfile({ businessName, ownerName, city });
      setPanNumber('');
      setFeedback({ type: 'success', text: 'Business profile saved to PostgreSQL.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save business profile.',
      });
    }
  };

  const handleSendEmailOtp = async () => {
    if (!profile.email) return;
    setFeedback(null);
    try {
      const res = await vendorApi.auth.requestEmailVerification(profile.email);
      if (res.data.sandboxPreviewOtp) setEmailOtp(res.data.sandboxPreviewOtp);
      setFeedback({
        type: 'success',
        text: `Email OTP sent.${res.data.sandboxPreviewOtp ? ` Preview OTP: ${res.data.sandboxPreviewOtp}` : ''}`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to request email OTP.',
      });
    }
  };

  const handleVerifyEmailOtp = async () => {
    if (!profile.email || !emailOtp.trim()) return;
    setFeedback(null);
    try {
      await vendorApi.auth.verifyEmail({ email: profile.email, otp: emailOtp.trim() });
      setEmailOtp('');
      await refetchProfile();
      setFeedback({ type: 'success', text: 'Vendor email verified cleanly.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Email verification failed.',
      });
    }
  };

  const handleSendPhoneOtp = async () => {
    const phone = profile.user?.phone || supportPhone;
    if (!phone) {
      setFeedback({ type: 'error', text: 'Enter a support/account phone number first.' });
      return;
    }
    setFeedback(null);
    try {
      const res = await vendorApi.auth.requestOtp({
        identifier: phone,
        purpose: 'VERIFY_PHONE',
      });
      if (res.data.sandboxPreviewOtp) setPhoneOtp(res.data.sandboxPreviewOtp);
      setFeedback({
        type: 'success',
        text: `Phone verification OTP sent.${res.data.sandboxPreviewOtp ? ` Preview OTP: ${res.data.sandboxPreviewOtp}` : ''}`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to request phone OTP.',
      });
    }
  };

  const handleVerifyPhoneOtp = async () => {
    const phone = profile.user?.phone || supportPhone;
    if (!phone || !phoneOtp.trim()) return;
    setFeedback(null);
    try {
      await vendorApi.auth.verifyOtp({
        identifier: phone,
        otp: phoneOtp.trim(),
        purpose: 'VERIFY_PHONE',
      });
      setPhoneOtp('');
      await refetchProfile();
      setFeedback({ type: 'success', text: 'Phone verification OTP confirmed.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Phone verification failed.',
      });
    }
  };

  const handleUploadDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docFile) {
      setFeedback({ type: 'error', text: 'Select a PDF, PNG, JPEG, or WEBP document first.' });
      return;
    }
    setFeedback(null);
    const formData = new FormData();
    formData.append('file', docFile);
    formData.append('documentType', docType);
    if (profile.id) formData.append('vendorId', profile.id);

    try {
      await uploadDocument.mutateAsync(formData);
      setDocFile(null);
      setFeedback({
        type: 'success',
        text: 'Document uploaded, malware-scanned, and queued for admin verification.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Document upload failed.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-stone-900 dark:text-stone-50">
          Business Profile, Verification &amp; Sessions
        </h1>
        <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
          Complete email/phone verification, update business profile, and submit compliance
          documents.
        </p>
      </div>

      {profile.status && (!profile.isVerified || profile.status !== 'APPROVED') && (
        <NoticeBanner
          title={`Vendor Status: ${profile.status}`}
          description="Catalog and order fulfillment mutations require admin verification (APPROVED). Submit your business details and documents below."
          tone="warning"
        />
      )}

      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`rounded-2xl border px-4 py-3 text-xs font-semibold ${
            feedback.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300'
              : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold">Business Profile</h2>
            <Badge variant={profile.isVerified ? 'success' : 'warning'}>
              {profile.status ?? 'PENDING'} {profile.isVerified ? '• Verified' : '• Unverified'}
            </Badge>
          </div>
          <form onSubmit={handleSaveBusinessProfile} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">Business Name</label>
                <Input
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Owner Name</label>
                <Input value={ownerName} onChange={(e) => setOwnerName(e.target.value)} required />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">City</label>
                <Input value={city} onChange={(e) => setCity(e.target.value)} required />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Category</label>
                <select
                  value={categorySlug}
                  onChange={(e) => setCategorySlug(e.target.value)}
                  aria-label="Business category"
                  className="h-10 w-full rounded-xl border border-[#EAE2D6] bg-[#FFFDF9] px-3 text-xs dark:border-[#2B252E] dark:bg-[#171419]"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.slug}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">GSTIN (Optional)</label>
                <Input
                  value={gstNumber}
                  onChange={(e) => setGstNumber(e.target.value)}
                  placeholder="29ABCDE1234F1Z5"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  PAN (Optional{bp?.panMasked ? `, saved: ${bp.panMasked}` : ''})
                </label>
                <Input
                  value={panNumber}
                  onChange={(e) => setPanNumber(e.target.value)}
                  placeholder="ABCDE1234F"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">Support Email</label>
                <Input
                  type="email"
                  value={supportEmail}
                  onChange={(e) => setSupportEmail(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Support Phone</label>
                <Input
                  value={supportPhone}
                  onChange={(e) => setSupportPhone(e.target.value)}
                />
              </div>
            </div>
            <Button type="submit" disabled={updateProfile.isPending}>
              {updateProfile.isPending ? 'Saving...' : 'Save Business Profile'}
            </Button>
          </form>
        </Card>

        <div className="space-y-6">
          <Card className="p-6 space-y-4">
            <div className="flex items-center gap-2 font-display text-base font-bold">
              <ShieldCheck className="h-4 w-4 text-emerald-600" /> Email &amp; Phone Verification
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span>Email ({profile.email ?? vendor.email})</span>
                <Badge variant={profile.user?.emailVerified ? 'success' : 'warning'}>
                  {profile.user?.emailVerified ? 'Verified' : 'Pending'}
                </Badge>
              </div>
              {!profile.user?.emailVerified && (
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => void handleSendEmailOtp()}>
                    Send OTP
                  </Button>
                  <Input
                    value={emailOtp}
                    onChange={(e) => setEmailOtp(e.target.value)}
                    placeholder="Email OTP"
                    className="h-9"
                  />
                  <Button size="sm" onClick={() => void handleVerifyEmailOtp()}>
                    Verify
                  </Button>
                </div>
              )}
            </div>

            <div className="space-y-2 border-t border-[#EAE2D6] pt-3 text-xs dark:border-[#2B252E]">
              <div className="flex items-center justify-between">
                <span>Phone ({profile.user?.phone ?? (supportPhone || 'Not set')})</span>
                <Badge variant={profile.user?.phoneVerified ? 'success' : 'warning'}>
                  {profile.user?.phoneVerified ? 'Verified' : 'Pending'}
                </Badge>
              </div>
              {!profile.user?.phoneVerified && (
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => void handleSendPhoneOtp()}>
                    Send OTP
                  </Button>
                  <Input
                    value={phoneOtp}
                    onChange={(e) => setPhoneOtp(e.target.value)}
                    placeholder="Phone OTP"
                    className="h-9"
                  />
                  <Button size="sm" onClick={() => void handleVerifyPhoneOtp()}>
                    Verify
                  </Button>
                </div>
              )}
            </div>
          </Card>

          <Card className="p-6 space-y-4">
            <div className="flex items-center gap-2 font-display text-base font-bold">
              <FileUp className="h-4 w-4 text-orange-600" /> Compliance Document Submission
            </div>
            <form onSubmit={handleUploadDocument} className="space-y-3">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <select
                  value={docType}
                  onChange={(e) =>
                    setDocType(
                      e.target.value as 'BUSINESS_LICENSE' | 'GST_CERTIFICATE' | 'IDENTITY_KYC',
                    )
                  }
                  aria-label="Document Type"
                  className="h-10 rounded-xl border border-[#EAE2D6] bg-[#FFFDF9] px-3 text-xs dark:border-[#2B252E] dark:bg-[#171419]"
                >
                  <option value="BUSINESS_LICENSE">Business License</option>
                  <option value="GST_CERTIFICATE">GST Certificate</option>
                  <option value="IDENTITY_KYC">Owner Identity KYC</option>
                </select>
                <Input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp"
                  onChange={(e) => setDocFile(e.target.files?.[0] ?? null)}
                />
              </div>
              <Button type="submit" size="sm" disabled={uploadDocument.isPending}>
                {uploadDocument.isPending ? 'Scanning & Uploading...' : 'Submit Document'}
              </Button>
            </form>

            {docs.length > 0 && (
              <div className="space-y-2 border-t border-[#EAE2D6] pt-3 dark:border-[#2B252E]">
                {docs.map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between rounded-xl border border-[#EAE2D6] p-2.5 text-xs dark:border-[#2B252E]"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="truncate font-semibold">{d.originalFilename}</div>
                      <div className="text-stone-500">{d.documentType} • Scan: {d.scanStatus}</div>
                    </div>
                    <Badge
                      variant={
                        d.verificationStatus === 'VERIFIED'
                          ? 'success'
                          : d.verificationStatus === 'REJECTED'
                            ? 'danger'
                            : 'warning'
                      }
                    >
                      {d.verificationStatus}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="flex items-center justify-between p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-400">
              <Palette className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-sm font-bold">Portal Appearance</h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">Light &amp; Dark Theme</p>
            </div>
          </div>
          <ThemeToggle />
        </Card>

        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-bold">Active Sessions ({sessions.length})</h2>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                void vendorApi.auth.logoutAll().finally(() => logout());
              }}
            >
              Sign Out All
            </Button>
          </div>
          <div className="space-y-2">
            {sessions.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between rounded-xl border border-[#EAE2D6] p-2.5 text-xs dark:border-[#2B252E]"
              >
                <span className="truncate pr-2">{s.userAgent || 'Browser Session'}</span>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="Revoke session"
                  onClick={() => revokeSession.mutate(s.id)}
                >
                  <Trash2 className="h-4 w-4 text-rose-600" />
                </Button>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
