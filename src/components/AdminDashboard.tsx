import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ExternalLink,
  ImagePlus,
  KeyRound,
  LogOut,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  auth,
  normalizeLocalhostUrl,
  signInWithGoogle,
  signOutUser,
} from '../firebase';
import { ExhibitItem, ROOMS, RoomId } from '../data/museumContent';
import {
  clearAccessToken,
  openGoogleDriveImagePicker,
  resolveGoogleClientId,
} from '../services/googleAuth';

interface AdminCapsule {
  id: string;
  title: string;
  occasion?: string;
  unlockDate: string;
  sealLabel?: string;
  message: string;
}

interface AdminDashboardProps {
  onBackToMuseum: () => void;
  onDataUpdated: () => void;
}

async function compressDataUrl(src: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1280;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        if (width > height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas unsupported'));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      const webp = canvas.toDataURL('image/webp', 0.82);
      if (webp.length < 680000) {
        resolve(webp);
        return;
      }
      resolve(canvas.toDataURL('image/jpeg', 0.72));
    };
    img.onerror = () => reject(new Error('Invalid image file'));
    img.src = src;
  });
}

async function compressImageFile(file: File): Promise<string> {
  const raw = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Unable to read file'));
    reader.readAsDataURL(file);
  });
  return compressDataUrl(raw);
}

export function AdminDashboard({
  onBackToMuseum,
  onDataUpdated,
}: AdminDashboardProps) {
  const [user, setUser] = useState<User | null>(null);
  const [isCurator, setIsCurator] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [claimPasscode, setClaimPasscode] = useState('');
  const [tab, setTab] = useState<'exhibits' | 'capsules' | 'secret'>('exhibits');

  const [exhibits, setExhibits] = useState<ExhibitItem[]>([]);
  const [capsules, setCapsules] = useState<AdminCapsule[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [pickerErr, setPickerErr] = useState<string | null>(null);
  const [importingBatch, setImportingBatch] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  // Add / Edit Exhibit Form
  const [editingId, setEditingId] = useState<string | null>(null);
  const [exRoomId, setExRoomId] = useState<RoomId | 'secret'>('room-02');
  const [exTitle, setExTitle] = useState('');
  const [exSubtitle, setExSubtitle] = useState('');
  const [exStory, setExStory] = useState('');
  const [exImageData, setExImageData] = useState('');
  const [exOrder, setExOrder] = useState(1);
  const [saving, setSaving] = useState(false);

  // New Capsule Form
  const [capTitle, setCapTitle] = useState('');
  const [capOccasion, setCapOccasion] = useState('');
  const [capDate, setCapDate] = useState('2027-06-15');
  const [capSeal, setCapSeal] = useState('2027');
  const [capMessage, setCapMessage] = useState('');

  // Secret Config Form
  const [secLetterTitle, setSecLetterTitle] = useState('');
  const [secLetterBody, setSecLetterBody] = useState('');
  const [secVideoUrl, setSecVideoUrl] = useState('');
  const [secVideoCaption, setSecVideoCaption] = useState('');
  const [secSurpriseTitle, setSecSurpriseTitle] = useState('');
  const [secSurpriseBody, setSecSurpriseBody] = useState('');
  const [secNewPasscode, setSecNewPasscode] = useState('');

  const hasGoogleClientId = Boolean(resolveGoogleClientId());

  const getAuthHeaders = async () => {
    const token = await auth.currentUser?.getIdToken();
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    };
  };

  const loadDashboard = async () => {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/admin/dashboard', { headers });
    if (!res.ok) return;
    const data = await res.json();
    setExhibits(data.exhibits || []);
    setCapsules(data.capsules || []);
    if (data.secret) {
      setSecLetterTitle(data.secret.letterTitle || '');
      setSecLetterBody(data.secret.letterBody || '');
      setSecVideoUrl(data.secret.videoUrl || '');
      setSecVideoCaption(data.secret.videoCaption || '');
      setSecSurpriseTitle(data.secret.finalSurpriseTitle || '');
      setSecSurpriseBody(data.secret.finalSurpriseBody || '');
    }
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      setCheckingAuth(true);
      if (!u) {
        clearAccessToken();
        setIsCurator(false);
        setCheckingAuth(false);
        return;
      }
      try {
        const token = await u.getIdToken();
        const res = await fetch('/api/admin/status', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        setIsCurator(Boolean(data.isCurator));
        if (data.isCurator) {
          await loadDashboard();
        }
      } catch {
        setIsCurator(false);
      } finally {
        setCheckingAuth(false);
      }
    });
    return () => unsub();
  }, []);

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request' ||
        code === 'auth/unauthorized-domain'
      ) {
        setAuthError(
          'Browser popup was blocked or closed. Use the "Open in Browser to Sign In" link below.'
        );
      } else {
        setAuthError('Unable to sign in with Google right now.');
      }
    }
  };

  const handleClaimCurator = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const headers = await getAuthHeaders();
    const res = await fetch('/api/admin/claim', {
      method: 'POST',
      headers,
      body: JSON.stringify({ passcode: claimPasscode }),
    });
    const data = await res.json();
    if (!res.ok) {
      setAuthError(data.error || 'Incorrect curator key.');
      return;
    }
    setIsCurator(true);
    setClaimPasscode('');
    await loadDashboard();
  };

  const startEditExhibit = (ex: ExhibitItem) => {
    setEditingId(ex.id);
    setExRoomId(ex.roomId);
    setExTitle(ex.title);
    setExSubtitle(ex.subtitle || '');
    setExStory(ex.story);
    setExImageData(ex.imageData || '');
    setExOrder(ex.displayOrder || 1);
    setStatusMsg(`Editing "${ex.title}". Upload a photo or update the story, then save.`);
  };

  const clearExhibitForm = () => {
    setEditingId(null);
    setExTitle('');
    setExSubtitle('');
    setExStory('');
    setExImageData('');
  };

  const handlePhotoUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setPickerErr(null);

    if (files.length === 1) {
      try {
        const compressed = await compressImageFile(files[0]);
        setExImageData(compressed);
        if (!exTitle.trim()) {
          setExTitle(files[0].name.replace(/\.[^.]+$/, ''));
        }
        setStatusMsg('Photograph optimized & ready to publish.');
      } catch {
        setPickerErr('Could not read that image. Try JPEG, PNG, or WebP.');
      }
      return;
    }

    setImportingBatch(true);
    setStatusMsg(null);
    try {
      const headers = await getAuthHeaders();
      let imported = 0;
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const compressed = await compressImageFile(file);
        const cleanTitle = file.name.replace(/\.[^.]+$/, '') || `Memory ${i + 1}`;
        const res = await fetch('/api/admin/exhibits', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            roomId: exRoomId,
            title: cleanTitle.slice(0, 160),
            subtitle: 'Curated Photograph · Click Edit to Add Date',
            story:
              exStory.trim() ||
              'A treasured photograph added to our museum. Click Edit in Curator Studio to write the full memory behind this day.',
            imageData: compressed,
            displayOrder: exOrder + i,
            isPlaceholder: false,
          }),
        });
        if (res.ok) imported++;
      }
      setStatusMsg(`Imported ${imported} photographs directly into ${exRoomId}.`);
      await loadDashboard();
      onDataUpdated();
    } catch {
      setPickerErr('Batch upload encountered an error.');
    } finally {
      setImportingBatch(false);
    }
  };

  const handleGooglePickerImport = async () => {
    setPickerErr(null);
    setStatusMsg(null);
    setImportingBatch(true);
    try {
      const picked = await openGoogleDriveImagePicker();
      if (picked.length === 0) {
        setImportingBatch(false);
        return;
      }
      if (picked.length === 1 && !exImageData) {
        const compressed = await compressDataUrl(picked[0].dataUrl);
        setExImageData(compressed);
        if (!exTitle.trim()) {
          setExTitle(picked[0].name.replace(/\.[^.]+$/, ''));
        }
        setStatusMsg(`Selected "${picked[0].name}" from Google Drive. Add your story and publish.`);
      } else {
        const headers = await getAuthHeaders();
        let imported = 0;
        for (let i = 0; i < picked.length; i++) {
          const compressed = await compressDataUrl(picked[i].dataUrl);
          const cleanTitle = picked[i].name.replace(/\.[^.]+$/, '') || `Google Photo ${i + 1}`;
          const res = await fetch('/api/admin/exhibits', {
            method: 'POST',
            headers,
            body: JSON.stringify({
              roomId: exRoomId,
              title: cleanTitle.slice(0, 160),
              subtitle: 'Imported from Google Drive',
              story:
                'A favorite moment chosen from Google. Click Edit in Curator Studio to add the story of this day.',
              imageData: compressed,
              displayOrder: exOrder + i,
              isPlaceholder: false,
            }),
          });
          if (res.ok) imported++;
        }
        setStatusMsg(`Imported ${imported} photos from Google Drive into ${exRoomId}.`);
        await loadDashboard();
        onDataUpdated();
      }
    } catch (err) {
      setPickerErr(err instanceof Error ? err.message : 'Unable to open Google Picker.');
    } finally {
      setImportingBatch(false);
    }
  };

  const handleSaveExhibit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/admin/exhibits', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          id: editingId || undefined,
          roomId: exRoomId,
          title: exTitle,
          subtitle: exSubtitle,
          story: exStory,
          imageData: exImageData,
          displayOrder: exOrder,
          isPlaceholder: false,
        }),
      });
      if (!res.ok) throw new Error('Save failed');
      clearExhibitForm();
      setStatusMsg(editingId ? 'Exhibit updated in the museum.' : 'Exhibit published to the museum.');
      await loadDashboard();
      onDataUpdated();
    } catch {
      setStatusMsg('Error saving exhibit.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteExhibit = async (id: string) => {
    const headers = await getAuthHeaders();
    await fetch(`/api/admin/exhibits/${id}`, { method: 'DELETE', headers });
    if (editingId === id) clearExhibitForm();
    await loadDashboard();
    onDataUpdated();
  };

  const handleAddCapsule = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/admin/capsules', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          title: capTitle,
          occasion: capOccasion,
          unlockDate: capDate,
          sealLabel: capSeal,
          message: capMessage,
        }),
      });
      if (!res.ok) throw new Error('Save failed');
      setCapTitle('');
      setCapOccasion('');
      setCapMessage('');
      setStatusMsg('2027 Time Capsule sealed and saved.');
      await loadDashboard();
      onDataUpdated();
    } catch {
      setStatusMsg('Error saving time capsule.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCapsule = async (id: string) => {
    const headers = await getAuthHeaders();
    await fetch(`/api/admin/capsules/${id}`, { method: 'DELETE', headers });
    await loadDashboard();
    onDataUpdated();
  };

  const handleSaveSecret = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/admin/secret', {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          letterTitle: secLetterTitle,
          letterBody: secLetterBody,
          videoUrl: secVideoUrl,
          videoCaption: secVideoCaption,
          finalSurpriseTitle: secSurpriseTitle,
          finalSurpriseBody: secSurpriseBody,
          newPasscode: secNewPasscode || undefined,
        }),
      });
      if (!res.ok) throw new Error('Save failed');
      setSecNewPasscode('');
      setStatusMsg('Secret Exhibition updated securely.');
      await loadDashboard();
    } catch {
      setStatusMsg('Error updating secret exhibition.');
    } finally {
      setSaving(false);
    }
  };

  const standaloneHref =
    typeof window !== 'undefined' ? normalizeLocalhostUrl() || window.location.href : '#';

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="museum-spotlight min-h-screen px-4 pt-24 pb-24 sm:px-8"
    >
      <div className="mx-auto max-w-5xl">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-[#E8C589]/20 pb-5">
          <div className="flex items-center gap-4">
            <button
              onClick={onBackToMuseum}
              className="inline-flex items-center gap-2 rounded-full border border-[#E8C589]/30 px-4 py-2 text-xs tracking-[0.18em] text-[#E8C589] uppercase hover:bg-[#E8C589]/10"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Museum
            </button>
            <div>
              <p className="text-[10px] tracking-[0.25em] text-[#E8C589] uppercase">
                Private Management
              </p>
              <h1 className="font-serif-museum text-3xl text-[#F7F1E5]">
                Curator Studio
              </h1>
            </div>
          </div>

          {user && (
            <button
              onClick={() => {
                clearAccessToken();
                signOutUser();
              }}
              className="inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-xs text-[#A69B8D] hover:text-[#F7F1E5]"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out ({user.email})
            </button>
          )}
        </div>

        {checkingAuth ? (
          <div className="museum-frame rounded-2xl bg-[#121015]/80 p-12 text-center text-[#E8C589]">
            Checking curator credentials...
          </div>
        ) : !user ? (
          <div className="museum-frame mx-auto max-w-lg rounded-3xl bg-[#121015]/90 p-10 text-center">
            <ShieldCheck className="mx-auto mb-4 h-10 w-10 text-[#E8C589]" />
            <h2 className="font-serif-museum text-3xl text-[#F7F1E5]">
              Curator Sign-In
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#A69B8D]">
              Sign in with Google to upload multiple photos from your phone&apos;s Google
              Photos gallery or computer, edit any exhibit frame, seal 2027 time
              capsules, and attach your Secret Exhibition video message.
            </p>
            <button
              onClick={handleGoogleSignIn}
              className="mt-7 w-full rounded-full bg-[#E8C589] py-3.5 text-xs font-semibold tracking-[0.2em] text-[#09080A] uppercase transition hover:bg-[#f2d6a3]"
            >
              Sign in with Google
            </button>
            {authError && (
              <div className="mt-5 rounded-xl border border-[#C96A6B]/40 bg-[#C96A6B]/10 p-4 text-xs text-[#F7F1E5]">
                <p>{authError}</p>
                <a
                  href={standaloneHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-block font-medium text-[#E8C589] underline"
                >
                  Open in Browser to Sign In
                </a>
              </div>
            )}
          </div>
        ) : !isCurator ? (
          <div className="museum-frame mx-auto max-w-lg rounded-3xl bg-[#121015]/90 p-10 text-center">
            <KeyRound className="mx-auto mb-4 h-9 w-9 text-[#E8C589]" />
            <h2 className="font-serif-museum text-3xl text-[#F7F1E5]">
              Verify Curator Ownership
            </h2>
            <p className="mt-2 text-sm text-[#A69B8D]">
              Signed in as <span className="text-[#F7F1E5]">{user.email}</span>. Enter the
              Secret Exhibition key once to authorize this Google account as Museum
              Curator.
            </p>
            <form onSubmit={handleClaimCurator} className="mt-6 space-y-4">
              <input
                type="password"
                value={claimPasscode}
                onChange={(e) => setClaimPasscode(e.target.value)}
                placeholder="Enter secret vault key..."
                className="w-full rounded-full border border-[#E8C589]/35 bg-[#09080A] px-4 py-3 text-center text-[#F7F1E5] focus:border-[#E8C589] focus:outline-none"
              />
              {authError && <p className="text-xs text-[#C96A6B]">{authError}</p>}
              <button
                type="submit"
                className="w-full rounded-full bg-[#E8C589] py-3 text-xs font-semibold tracking-[0.2em] text-[#09080A] uppercase"
              >
                Authorize Curator Access
              </button>
            </form>
          </div>
        ) : (
          <div className="space-y-8">
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'exhibits', label: 'Exhibits & Photos' },
                { id: 'capsules', label: '2027 Time Capsules' },
                { id: 'secret', label: 'Secret Exhibition & Video' },
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id as typeof tab)}
                  className={`rounded-full px-5 py-2 text-xs tracking-[0.18em] uppercase transition ${
                    tab === t.id
                      ? 'bg-[#E8C589] font-semibold text-[#09080A]'
                      : 'border border-[#E8C589]/25 text-[#A69B8D] hover:text-[#F7F1E5]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {statusMsg && (
              <div className="flex items-center gap-2 rounded-xl border border-[#E8C589]/40 bg-[#E8C589]/10 px-4 py-3 text-sm text-[#E8C589]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{statusMsg}</span>
              </div>
            )}

            {pickerErr && (
              <div
                role="alert"
                className="rounded-xl border border-[#C96A6B]/40 bg-[#C96A6B]/10 px-4 py-3 text-sm text-[#F7F1E5]"
              >
                {pickerErr}
              </div>
            )}

            {/* TAB 1: EXHIBITS & PHOTOGRAPHS */}
            {tab === 'exhibits' && (
              <div className="grid gap-8 lg:grid-cols-5">
                <form
                  onSubmit={handleSaveExhibit}
                  className="museum-frame space-y-4 rounded-2xl bg-[#121015]/85 p-6 lg:col-span-2"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="font-serif-museum flex items-center gap-2 text-2xl text-[#F7F1E5]">
                      <ImagePlus className="h-5 w-5 text-[#E8C589]" />
                      {editingId ? 'Edit Exhibit' : 'Add Photos & Memories'}
                    </h2>
                    {editingId && (
                      <button
                        type="button"
                        onClick={clearExhibitForm}
                        className="inline-flex items-center gap-1 text-xs text-[#A69B8D] hover:text-[#F7F1E5]"
                      >
                        <X className="h-3.5 w-3.5" />
                        Cancel
                      </button>
                    )}
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] tracking-[0.18em] text-[#A69B8D] uppercase">
                      Target Room
                    </label>
                    <select
                      value={exRoomId}
                      onChange={(e) => setExRoomId(e.target.value as RoomId | 'secret')}
                      className="w-full rounded-xl border border-[#E8C589]/25 bg-[#09080A] px-3 py-2.5 text-sm text-[#F7F1E5]"
                    >
                      {ROOMS.map((r) => (
                        <option key={r.id} value={r.id}>
                          Room {r.number} — {r.title}
                        </option>
                      ))}
                      <option value="secret">Secret Exhibition — Private Gallery</option>
                    </select>
                  </div>

                  {/* Drag & Drop + Google Photos Shortcut + Google Picker */}
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragActive(true);
                    }}
                    onDragLeave={() => setDragActive(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragActive(false);
                      handlePhotoUpload(e.dataTransfer.files);
                    }}
                    className={`space-y-3 rounded-xl border border-dashed p-4 transition ${
                      dragActive
                        ? 'border-[#E8C589] bg-[#E8C589]/10'
                        : 'border-[#E8C589]/35 bg-[#09080A]/65'
                    }`}
                  >
                    <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#E8C589]/35 bg-[#E8C589]/10 px-3 py-2.5 text-center text-xs tracking-[0.12em] text-[#E8C589] uppercase hover:bg-[#E8C589]/20">
                      <Upload className="h-4 w-4 shrink-0" />
                      <span>
                        {importingBatch
                          ? 'Importing...'
                          : 'Select 1 or Multiple Photos (Phone / Google Photos)'}
                      </span>
                      <input
                        type="file"
                        multiple
                        accept="image/*"
                        onChange={(e) => handlePhotoUpload(e.target.files)}
                        className="hidden"
                      />
                    </label>

                    <div className="grid grid-cols-1 gap-2">
                      <a
                        href="https://photos.google.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#121015] px-3 py-2 text-xs text-[#F7F1E5] transition hover:border-[#E8C589]/50 hover:text-[#E8C589]"
                      >
                        <ExternalLink className="h-3.5 w-3.5 text-[#E8C589]" />
                        Open Google Photos in New Tab (Download / Drag Here)
                      </a>

                      {hasGoogleClientId && (
                        <button
                          type="button"
                          disabled={importingBatch}
                          onClick={handleGooglePickerImport}
                          className="gsi-material-button inline-flex w-full items-center justify-center gap-2.5 rounded-lg border border-neutral-600 bg-neutral-900 px-4 py-2 text-xs font-medium text-white transition hover:bg-neutral-800 disabled:opacity-45"
                        >
                          <span>Pick from Google Drive / Images</span>
                        </button>
                      )}
                    </div>

                    <input
                      value={exImageData.startsWith('data:') ? '' : exImageData}
                      onChange={(e) => setExImageData(e.target.value)}
                      placeholder="Or paste direct photo URL (https://...)"
                      className="w-full rounded-lg border border-white/10 bg-[#121015] px-3 py-1.5 text-xs text-[#F7F1E5]"
                    />
                    {exImageData && (
                      <img
                        src={exImageData}
                        alt="Preview"
                        className="mt-2 h-32 w-full rounded-lg object-cover"
                      />
                    )}
                  </div>

                  <input
                    required
                    value={exTitle}
                    onChange={(e) => setExTitle(e.target.value)}
                    placeholder="Memory Title"
                    className="w-full rounded-xl border border-[#E8C589]/25 bg-[#09080A] px-3.5 py-2.5 text-sm text-[#F7F1E5]"
                  />

                  <input
                    value={exSubtitle}
                    onChange={(e) => setExSubtitle(e.target.value)}
                    placeholder="Date or Location (e.g., Algiers · October 2025)"
                    className="w-full rounded-xl border border-[#E8C589]/25 bg-[#09080A] px-3.5 py-2.5 text-sm text-[#F7F1E5]"
                  />

                  <textarea
                    required
                    rows={4}
                    value={exStory}
                    onChange={(e) => setExStory(e.target.value)}
                    placeholder="What do you remember about this moment?"
                    className="w-full rounded-xl border border-[#E8C589]/25 bg-[#09080A] px-3.5 py-2.5 text-sm text-[#F7F1E5]"
                  />

                  <div className="flex items-center justify-between">
                    <label className="text-xs text-[#A69B8D]">Order</label>
                    <input
                      type="number"
                      value={exOrder}
                      onChange={(e) => setExOrder(Number(e.target.value))}
                      className="w-24 rounded-lg border border-[#E8C589]/25 bg-[#09080A] px-3 py-1.5 text-sm text-[#F7F1E5]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#E8C589] py-3 text-xs font-semibold tracking-[0.2em] text-[#09080A] uppercase hover:bg-[#f2d6a3]"
                  >
                    <Plus className="h-4 w-4" />
                    {saving
                      ? 'Saving...'
                      : editingId
                      ? 'Save Changes'
                      : 'Publish Single Exhibit'}
                  </button>
                </form>

                <div className="space-y-3 lg:col-span-3">
                  <h3 className="font-serif-museum text-2xl text-[#F7F1E5]">
                    Curated Gallery Inventory ({exhibits.length})
                  </h3>
                  <div className="max-h-[70vh] space-y-3 overflow-y-auto pr-1">
                    {exhibits.map((ex) => (
                      <div
                        key={ex.id}
                        className={`flex items-start justify-between gap-4 rounded-xl border p-4 transition ${
                          editingId === ex.id
                            ? 'border-[#E8C589] bg-[#1a1520]'
                            : 'border-[#E8C589]/20 bg-[#121015]/80'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          {ex.imageData ? (
                            <img
                              src={ex.imageData}
                              alt={ex.title}
                              className="h-14 w-14 shrink-0 rounded-lg object-cover"
                            />
                          ) : (
                            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-black/40 text-[10px] text-[#A69B8D]">
                              No Img
                            </div>
                          )}
                          <div>
                            <span className="text-[10px] tracking-[0.2em] text-[#E8C589] uppercase">
                              {ex.roomId} {ex.isPlaceholder ? '· Placeholder' : ''}
                            </span>
                            <h4 className="font-serif-museum text-lg text-[#F7F1E5]">
                              {ex.title}
                            </h4>
                            <p className="line-clamp-2 text-xs text-[#A69B8D]">
                              {ex.story}
                            </p>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            onClick={() => startEditExhibit(ex)}
                            aria-label="Edit exhibit"
                            className="rounded-lg p-2 text-[#A69B8D] hover:bg-[#E8C589]/15 hover:text-[#E8C589]"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteExhibit(ex.id)}
                            aria-label="Delete exhibit"
                            className="rounded-lg p-2 text-[#A69B8D] hover:bg-[#C96A6B]/15 hover:text-[#C96A6B]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: 2027 TIME CAPSULES */}
            {tab === 'capsules' && (
              <div className="grid gap-8 lg:grid-cols-5">
                <form
                  onSubmit={handleAddCapsule}
                  className="museum-frame space-y-4 rounded-2xl bg-[#121015]/85 p-6 lg:col-span-2"
                >
                  <h2 className="font-serif-museum flex items-center gap-2 text-2xl text-[#F7F1E5]">
                    <Calendar className="h-5 w-5 text-[#E8C589]" />
                    Seal a 2027 Capsule
                  </h2>
                  <input
                    required
                    value={capTitle}
                    onChange={(e) => setCapTitle(e.target.value)}
                    placeholder="Capsule Title"
                    className="w-full rounded-xl border border-[#E8C589]/25 bg-[#09080A] px-3.5 py-2.5 text-sm text-[#F7F1E5]"
                  />
                  <input
                    value={capOccasion}
                    onChange={(e) => setCapOccasion(e.target.value)}
                    placeholder="Occasion (e.g., Maroua's Birthday)"
                    className="w-full rounded-xl border border-[#E8C589]/25 bg-[#09080A] px-3.5 py-2.5 text-sm text-[#F7F1E5]"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-[10px] text-[#A69B8D] uppercase">
                        Unlock Date
                      </label>
                      <input
                        type="date"
                        required
                        value={capDate}
                        onChange={(e) => setCapDate(e.target.value)}
                        className="w-full rounded-xl border border-[#E8C589]/25 bg-[#09080A] px-3 py-2 text-sm text-[#F7F1E5]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[10px] text-[#A69B8D] uppercase">
                        Seal Stamp
                      </label>
                      <input
                        value={capSeal}
                        onChange={(e) => setCapSeal(e.target.value)}
                        className="w-full rounded-xl border border-[#E8C589]/25 bg-[#09080A] px-3 py-2 text-sm text-[#F7F1E5]"
                      />
                    </div>
                  </div>
                  <textarea
                    required
                    rows={5}
                    value={capMessage}
                    onChange={(e) => setCapMessage(e.target.value)}
                    placeholder="Message revealed only once the unlock date arrives..."
                    className="w-full rounded-xl border border-[#E8C589]/25 bg-[#09080A] px-3.5 py-2.5 text-sm text-[#F7F1E5]"
                  />
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full rounded-full bg-[#E8C589] py-3 text-xs font-semibold tracking-[0.2em] text-[#09080A] uppercase"
                  >
                    Seal Capsule
                  </button>
                </form>

                <div className="space-y-3 lg:col-span-3">
                  <h3 className="font-serif-museum text-2xl text-[#F7F1E5]">
                    Scheduled Capsules ({capsules.length})
                  </h3>
                  {capsules.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-start justify-between gap-4 rounded-xl border border-[#E8C589]/20 bg-[#121015]/80 p-4"
                    >
                      <div>
                        <span className="text-[11px] tracking-[0.18em] text-[#E8C589] uppercase">
                          Unlocks {c.unlockDate} · {c.occasion}
                        </span>
                        <h4 className="font-serif-museum text-xl text-[#F7F1E5]">
                          {c.title}
                        </h4>
                        <p className="mt-1 line-clamp-2 text-xs text-[#A69B8D]">
                          {c.message}
                        </p>
                      </div>
                      <button
                        onClick={() => handleDeleteCapsule(c.id)}
                        className="rounded-lg p-2 text-[#A69B8D] hover:text-[#C96A6B]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 3: SECRET EXHIBITION */}
            {tab === 'secret' && (
              <form
                onSubmit={handleSaveSecret}
                className="museum-frame space-y-5 rounded-2xl bg-[#121015]/85 p-6 sm:p-8"
              >
                <h2 className="font-serif-museum text-2xl text-[#F7F1E5]">
                  Secret Exhibition Settings
                </h2>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs text-[#A69B8D]">
                      Video Message URL (MP4, Google Drive share link, or Unlisted YouTube)
                    </label>
                    <input
                      value={secVideoUrl}
                      onChange={(e) => setSecVideoUrl(e.target.value)}
                      placeholder="https://drive.google.com/file/d/.../view"
                      className="w-full rounded-xl border border-[#E8C589]/25 bg-[#09080A] px-3.5 py-2.5 text-sm text-[#F7F1E5]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-[#A69B8D]">
                      Video Caption
                    </label>
                    <input
                      value={secVideoCaption}
                      onChange={(e) => setSecVideoCaption(e.target.value)}
                      className="w-full rounded-xl border border-[#E8C589]/25 bg-[#09080A] px-3.5 py-2.5 text-sm text-[#F7F1E5]"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs text-[#A69B8D]">
                    Handwritten Letter Title
                  </label>
                  <input
                    value={secLetterTitle}
                    onChange={(e) => setSecLetterTitle(e.target.value)}
                    className="w-full rounded-xl border border-[#E8C589]/25 bg-[#09080A] px-3.5 py-2.5 text-sm text-[#F7F1E5]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs text-[#A69B8D]">
                    Handwritten Letter Body
                  </label>
                  <textarea
                    rows={6}
                    value={secLetterBody}
                    onChange={(e) => setSecLetterBody(e.target.value)}
                    className="w-full rounded-xl border border-[#E8C589]/25 bg-[#09080A] px-3.5 py-2.5 text-sm text-[#F7F1E5]"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs text-[#A69B8D]">
                      Final Surprise Title
                    </label>
                    <input
                      value={secSurpriseTitle}
                      onChange={(e) => setSecSurpriseTitle(e.target.value)}
                      className="w-full rounded-xl border border-[#E8C589]/25 bg-[#09080A] px-3.5 py-2.5 text-sm text-[#F7F1E5]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-[#A69B8D]">
                      Update Vault Passcode (leave blank to keep current)
                    </label>
                    <input
                      type="password"
                      value={secNewPasscode}
                      onChange={(e) => setSecNewPasscode(e.target.value)}
                      placeholder="Optional new passcode..."
                      className="w-full rounded-xl border border-[#E8C589]/25 bg-[#09080A] px-3.5 py-2.5 text-sm text-[#F7F1E5]"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs text-[#A69B8D]">
                    Final Surprise Message
                  </label>
                  <textarea
                    rows={3}
                    value={secSurpriseBody}
                    onChange={(e) => setSecSurpriseBody(e.target.value)}
                    className="w-full rounded-xl border border-[#E8C589]/25 bg-[#09080A] px-3.5 py-2.5 text-sm text-[#F7F1E5]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-full bg-[#E8C589] px-8 py-3 text-xs font-semibold tracking-[0.2em] text-[#09080A] uppercase"
                >
                  Save Secret Exhibition
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
}
