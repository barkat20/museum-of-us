import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  Calendar,
  Camera,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Feather,
  Heart,
  Lock,
  Play,
  Plus,
  Sparkles,
  Unlock,
  X,
} from 'lucide-react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  auth,
  db,
  handleFirestoreError,
  normalizeLocalhostUrl,
  OperationType,
  signInWithGoogle,
} from '../firebase';
import {
  ExhibitItem,
  ROOM_THREE_ARABIC_HEADER,
  ROOM_THREE_DECLARATIONS,
  ROOMS,
  RoomId,
  TimeCapsule,
} from '../data/museumContent';
import { EntranceCanvas } from './EntranceCanvas';

interface KeepsakeNote {
  id: string;
  ownerId: string;
  authorName: string;
  title: string;
  message: string;
  targetYear?: string;
  createdAt: string;
}

interface RoomGalleryProps {
  roomId: RoomId;
  exhibits: ExhibitItem[];
  capsules: TimeCapsule[];
  onBackToHall: () => void;
  onNavigateRoom: (roomId: RoomId) => void;
  onOpenCurator: () => void;
}

function getCountdownParts(dateStr: string) {
  const target = new Date(`${dateStr}T00:00:00Z`).getTime();
  const diff = Math.max(0, target - Date.now());
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const mins = Math.floor((diff / (1000 * 60)) % 60);
  return { days, hours, mins };
}

export function RoomGallery({
  roomId,
  exhibits,
  capsules,
  onBackToHall,
  onNavigateRoom,
  onOpenCurator,
}: RoomGalleryProps) {
  const room = ROOMS.find((r) => r.id === roomId) || ROOMS[0];
  const roomIndex = ROOMS.findIndex((r) => r.id === roomId);
  const prevRoom = roomIndex > 0 ? ROOMS[roomIndex - 1] : null;
  const nextRoom = roomIndex < ROOMS.length - 1 ? ROOMS[roomIndex + 1] : null;

  const roomExhibits = exhibits.filter((e) => e.roomId === roomId);
  const [selectedFrame, setSelectedFrame] = useState<ExhibitItem | null>(null);
  const [openCapsule, setOpenCapsule] = useState<TimeCapsule | null>(null);

  // Room 02 Cinema Slideshow
  const photoExhibits = roomExhibits.filter((e) => Boolean(e.imageData));
  const [cinemaIndex, setCinemaIndex] = useState<number | null>(null);

  // Live countdown tick for Room 06 Time Capsules
  const [, setTick] = useState(0);
  useEffect(() => {
    if (roomId !== 'room-06') return;
    const id = window.setInterval(() => setTick((t) => t + 1), 60_000);
    return () => window.clearInterval(id);
  }, [roomId]);

  // Room 07 Keepsake Notes (Firestore Web SDK with auth gate)
  const [user, setUser] = useState<User | null>(null);
  const [notes, setNotes] = useState<KeepsakeNote[]>([]);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteMessage, setNoteMessage] = useState('');
  const [noteYear, setNoteYear] = useState('2027');
  const [savingNote, setSavingNote] = useState(false);
  const [authPopupError, setAuthPopupError] = useState<string | null>(null);

  useEffect(() => {
    let unsubNotes: (() => void) | null = null;
    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      unsubNotes?.();
      unsubNotes = null;
      if (!currentUser) {
        setNotes([]);
        return;
      }
      const q = query(
        collection(db, 'keepsake_notes'),
        where('ownerId', '==', currentUser.uid)
      );
      unsubNotes = onSnapshot(
        q,
        (snap) => {
          const items = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<KeepsakeNote, 'id'>) }))
            .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
          setNotes(items);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'keepsake_notes')
      );
    });

    return () => {
      unsubAuth();
      unsubNotes?.();
    };
  }, []);

  const handleSaveKeepsake = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim() || !noteMessage.trim()) return;
    setSavingNote(true);
    setAuthPopupError(null);
    try {
      let currentUser = auth.currentUser;
      if (!currentUser) {
        currentUser = await signInWithGoogle();
      }
      if (!currentUser) return;

      await addDoc(collection(db, 'keepsake_notes'), {
        ownerId: currentUser.uid,
        authorName: currentUser.displayName || currentUser.email || 'Curator',
        title: noteTitle.trim().slice(0, 140),
        message: noteMessage.trim().slice(0, 2000),
        targetYear: noteYear.trim().slice(0, 32) || '2027',
        createdAt: new Date().toISOString(),
      });
      setNoteTitle('');
      setNoteMessage('');
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request' ||
        code === 'auth/unauthorized-domain'
      ) {
        setAuthPopupError(
          'Sign-in popup was blocked or closed. Open in a standalone browser tab to sign in.'
        );
      } else {
        handleFirestoreError(err, OperationType.CREATE, 'keepsake_notes');
      }
    } finally {
      setSavingNote(false);
    }
  };

  const handleDeleteNote = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'keepsake_notes', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `keepsake_notes/${id}`);
    }
  };

  const isBeginning = roomId === 'room-01';
  const isPhotographs = roomId === 'room-02';
  const isLittleThings = roomId === 'room-03';
  const isKintsugi = roomId === 'room-04';
  const isFuture = roomId === 'room-05';
  const isCapsules = roomId === 'room-06';
  const isUnfinished = roomId === 'room-07';

  const standaloneHref =
    typeof window !== 'undefined' ? normalizeLocalhostUrl() || window.location.href : '#';

  return (
    <motion.div
      key={roomId}
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      className={`relative min-h-screen overflow-hidden px-4 pt-24 pb-24 sm:px-8 lg:px-14 ${
        isKintsugi ? 'kintsugi-bg' : 'museum-spotlight'
      }`}
    >
      <div className="pointer-events-none fixed inset-0 opacity-45">
        <EntranceCanvas />
      </div>

      <div className="relative z-10 mx-auto max-w-6xl">
        {/* Top Room Breadcrumb */}
        <div className="mb-10 flex flex-wrap items-center justify-between gap-4 border-b border-[#E8C589]/15 pb-6">
          <button
            onClick={onBackToHall}
            className="inline-flex items-center gap-2 rounded-full border border-[#E8C589]/30 bg-[#121015]/80 px-4 py-2 text-xs tracking-[0.18em] text-[#E8C589] uppercase backdrop-blur-md transition hover:border-[#E8C589] hover:bg-[#E8C589]/10"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Central Hall
          </button>

          <div className="flex items-center gap-3">
            {isPhotographs && photoExhibits.length > 0 && (
              <button
                onClick={() => setCinemaIndex(0)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E8C589]/40 bg-[#E8C589]/10 px-4 py-1.5 text-xs tracking-[0.15em] text-[#E8C589] uppercase transition hover:bg-[#E8C589]/20"
              >
                <Play className="h-3 w-3" />
                Cinema Projection
              </button>
            )}
            {prevRoom && (
              <button
                onClick={() => onNavigateRoom(prevRoom.id)}
                className="rounded-full border border-white/10 bg-[#121015]/60 px-3.5 py-1.5 text-xs text-[#A69B8D] backdrop-blur-md transition hover:border-[#E8C589]/40 hover:text-[#F7F1E5]"
              >
                ← Room {prevRoom.number}
              </button>
            )}
            {nextRoom && (
              <button
                onClick={() => onNavigateRoom(nextRoom.id)}
                className="rounded-full border border-white/10 bg-[#121015]/60 px-3.5 py-1.5 text-xs text-[#A69B8D] backdrop-blur-md transition hover:border-[#E8C589]/40 hover:text-[#F7F1E5]"
              >
                Room {nextRoom.number} →
              </button>
            )}
          </div>
        </div>

        {/* Room Architectural Plaque Header */}
        <header className="mb-14 text-center">
          <p className="mb-3 text-xs tracking-[0.35em] text-[#E8C589] uppercase">
            Exhibition Room {room.number}
          </p>
          <h1 className="font-serif-museum text-4xl font-light tracking-wide text-[#F7F1E5] sm:text-6xl">
            {room.title}
          </h1>
          <p
            className={`mt-3 text-base sm:text-lg ${
              isLittleThings
                ? 'font-arabic-poem text-2xl text-[#E8C589]'
                : 'font-serif-museum italic text-[#E8C589]/90'
            }`}
            dir={isLittleThings ? 'rtl' : 'ltr'}
          >
            {room.subtitle}
          </p>
          <p className="mx-auto mt-5 max-w-2xl text-sm leading-relaxed text-[#A69B8D] sm:text-base">
            {room.description}
          </p>
        </header>

        {/* ROOM 01 — THE BEGINNING (Archival Timeline Gallery) */}
        {isBeginning && roomExhibits.length > 0 && (
          <section className="relative mx-auto max-w-4xl pl-6 sm:pl-10">
            <div className="absolute top-0 bottom-0 left-2 w-px bg-gradient-to-b from-[#E8C589]/70 via-[#E8C589]/25 to-transparent sm:left-4" />
            <div className="space-y-8">
              {roomExhibits.map((item, idx) => (
                <motion.article
                  key={item.id}
                  initial={{ opacity: 0, x: -14 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ delay: idx * 0.06, duration: 0.5 }}
                  onClick={() => setSelectedFrame(item)}
                  className="museum-frame group relative cursor-pointer overflow-hidden rounded-2xl bg-[#121015]/85 backdrop-blur-xl transition duration-300 hover:border-[#E8C589]/65"
                >
                  <span className="absolute top-8 -left-[22px] h-3 w-3 rounded-full border-2 border-[#09080A] bg-[#E8C589] shadow-[0_0_12px_rgba(232,197,137,0.75)] sm:-left-[30px]" />
                  <div className="grid sm:grid-cols-5">
                    {item.imageData && (
                      <div className="sm:col-span-2">
                        <img
                          src={item.imageData}
                          alt={item.title}
                          className="h-full min-h-[200px] w-full object-cover transition duration-700 group-hover:scale-105"
                        />
                      </div>
                    )}
                    <div className={`p-6 sm:p-8 ${item.imageData ? 'sm:col-span-3' : 'sm:col-span-5'}`}>
                      {item.subtitle && (
                        <p className="mb-1.5 text-[11px] tracking-[0.22em] text-[#E8C589] uppercase">
                          {item.subtitle}
                        </p>
                      )}
                      <h3 className="font-serif-museum text-2xl text-[#F7F1E5] sm:text-3xl">
                        {item.title}
                      </h3>
                      <p className="mt-3 text-sm leading-relaxed text-[#A69B8D]">
                        {item.story}
                      </p>
                      <span className="mt-4 inline-block text-xs tracking-[0.16em] text-[#E8C589] uppercase opacity-80 group-hover:opacity-100">
                        Inspect Plaque →
                      </span>
                    </div>
                  </div>
                </motion.article>
              ))}
            </div>
          </section>
        )}

        {/* ROOM 03 — THE LITTLE THINGS (Arabic Declarations + Climax) */}
        {isLittleThings && (
          <section className="space-y-12" dir="rtl">
            <div className="museum-frame mx-auto max-w-3xl rounded-2xl bg-[#121015]/85 p-8 text-center backdrop-blur-xl">
              <p className="font-arabic-display text-3xl text-[#E8C589] sm:text-4xl">
                {ROOM_THREE_ARABIC_HEADER.title}
              </p>
              <p className="font-arabic-poem mt-3 text-2xl text-[#F7F1E5]">
                {ROOM_THREE_ARABIC_HEADER.subtitle}
              </p>
              <p className="font-arabic-poem mt-2 text-lg text-[#A69B8D]">
                {ROOM_THREE_ARABIC_HEADER.tagline}
              </p>
            </div>

            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {ROOM_THREE_DECLARATIONS.filter((d) => !d.isClimax).map((item, idx) => (
                <motion.article
                  key={item.number}
                  initial={{ opacity: 0, y: 22 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ delay: idx * 0.05, duration: 0.5 }}
                  className="museum-frame group relative flex flex-col justify-between rounded-2xl bg-[#121015]/85 p-7 backdrop-blur-xl transition duration-300 hover:-translate-y-1 hover:border-[#E8C589]/55"
                >
                  <div>
                    <div className="mb-4 flex items-center justify-between">
                      <span className="font-serif-museum text-xs tracking-[0.25em] text-[#E8C589]">
                        {item.number}
                      </span>
                      <Heart className="h-4 w-4 text-[#C96A6B]/70 transition group-hover:scale-110 group-hover:text-[#C96A6B]" />
                    </div>
                    <h2 className="font-arabic-display mb-4 text-2xl font-semibold text-[#E8C589]">
                      {item.title}
                    </h2>
                    <p className="font-arabic-poem text-lg text-[#F7F1E5]/90">
                      {item.body}
                    </p>
                  </div>
                </motion.article>
              ))}
            </div>

            {ROOM_THREE_DECLARATIONS.filter((d) => d.isClimax).map((climax) => (
              <motion.div
                key={climax.number}
                initial={{ opacity: 0, scale: 0.97 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.7 }}
                className="relative overflow-hidden rounded-3xl border border-[#E8C589]/45 bg-gradient-to-b from-[#1a1416]/95 via-[#121015]/95 to-[#0d0b0e]/95 p-8 shadow-2xl backdrop-blur-xl sm:p-14"
              >
                <div className="pointer-events-none absolute -top-24 left-1/2 h-48 w-96 -translate-x-1/2 rounded-full bg-[#E8C589]/15 blur-3xl" />
                <div className="relative mx-auto max-w-3xl text-center">
                  <span className="font-serif-museum inline-block rounded-full border border-[#E8C589]/40 px-4 py-1 text-xs tracking-[0.3em] text-[#E8C589]">
                    {climax.number} · THE HEART OF THIS ROOM
                  </span>
                  <h2 className="font-arabic-display mt-6 text-3xl font-bold text-[#E8C589] sm:text-5xl">
                    {climax.title}
                  </h2>
                  <p className="font-arabic-poem mt-6 text-xl text-[#F7F1E5] sm:text-2xl">
                    {climax.body}
                  </p>

                  <div className="mt-10 border-t border-[#E8C589]/25 pt-8">
                    <p className="font-arabic-display text-2xl text-[#E8C589]">
                      {ROOM_THREE_ARABIC_HEADER.epilogueTitle}
                    </p>
                    {ROOM_THREE_ARABIC_HEADER.epilogueLines.map((line) => (
                      <p
                        key={line}
                        className="font-arabic-poem mt-2 text-xl text-[#F7F1E5]/95"
                      >
                        {line}
                      </p>
                    ))}
                  </div>
                </div>
              </motion.div>
            ))}
          </section>
        )}

        {/* ROOM 06 — TIME CAPSULES (2027) */}
        {isCapsules && (
          <section className="space-y-8">
            <div className="grid gap-6 md:grid-cols-2">
              {capsules.map((cap) => {
                const { days, hours, mins } = getCountdownParts(cap.unlockDate);
                return (
                  <motion.div
                    key={cap.id}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`museum-frame relative overflow-hidden rounded-2xl p-7 backdrop-blur-xl transition ${
                      cap.unlocked
                        ? 'bg-[#141118]/90 hover:border-[#E8C589]/60'
                        : 'bg-[#0e0c10]/85'
                    }`}
                  >
                    <div className="mb-4 flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 rounded-full border border-[#E8C589]/30 px-3 py-1 text-[11px] tracking-[0.2em] text-[#E8C589] uppercase">
                        <Calendar className="h-3.5 w-3.5" />
                        {cap.unlockDate}
                      </span>
                      {cap.unlocked ? (
                        <span className="inline-flex items-center gap-1.5 text-xs text-emerald-300">
                          <Unlock className="h-3.5 w-3.5" />
                          Unlocked
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs text-[#C96A6B]">
                          <Lock className="h-3.5 w-3.5" />
                          {days}d {hours}h {mins}m
                        </span>
                      )}
                    </div>

                    <h3 className="font-serif-museum text-2xl text-[#F7F1E5]">
                      {cap.title}
                    </h3>
                    {cap.occasion && (
                      <p className="mt-1 text-xs tracking-[0.15em] text-[#A69B8D] uppercase">
                        {cap.occasion}
                      </p>
                    )}

                    {cap.unlocked && cap.message ? (
                      <div className="mt-5">
                        <p className="line-clamp-3 text-sm leading-relaxed text-[#F7F1E5]/85">
                          {cap.message}
                        </p>
                        <button
                          onClick={() => setOpenCapsule(cap)}
                          className="mt-5 inline-flex items-center gap-2 rounded-full border border-[#E8C589]/40 bg-[#E8C589]/10 px-4 py-2 text-xs tracking-[0.18em] text-[#E8C589] uppercase transition hover:bg-[#E8C589]/20"
                        >
                          Read Capsule Letter
                        </button>
                      </div>
                    ) : (
                      <div className="mt-6 rounded-xl border border-white/10 bg-black/30 p-4 text-xs text-[#A69B8D]">
                        <Clock className="mb-2 h-4 w-4 text-[#C96A6B]" />
                        This glass capsule remains sealed until{' '}
                        <span className="text-[#F7F1E5]">{cap.unlockDate}</span>. Return on
                        that day to break the seal.
                      </div>
                    )}
                  </motion.div>
                );
              })}
            </div>
          </section>
        )}

        {/* GALLERY EXHIBITS (Rooms 02, 04, 05, plus curated items in 03/07) */}
        {!isCapsules && !isBeginning && (
          <section className={isLittleThings ? 'mt-16' : ''}>
            {roomExhibits.length > 0 && (
              <div
                className={`grid gap-7 ${
                  isFuture ? 'md:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-3'
                }`}
              >
                {roomExhibits.map((item, idx) => (
                  <motion.article
                    key={item.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.06, duration: 0.5 }}
                    onClick={() => setSelectedFrame(item)}
                    className={`museum-frame group cursor-pointer overflow-hidden rounded-2xl bg-[#121015]/85 backdrop-blur-xl transition duration-500 hover:-translate-y-1.5 hover:border-[#E8C589]/65 hover:shadow-[0_25px_70px_rgba(232,197,137,0.14)] ${
                      isKintsugi ? 'border-[#C9A86A]/35' : ''
                    }`}
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#0c0a0e]">
                      {item.imageData ? (
                        <img
                          src={item.imageData}
                          alt={item.title}
                          className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full flex-col items-center justify-center border-b border-[#E8C589]/15 bg-gradient-to-br from-[#16131b] to-[#0b090d] p-6 text-center">
                          {isFuture ? (
                            <Compass className="mb-3 h-8 w-8 text-[#A9C2D9]/60" />
                          ) : (
                            <Camera className="mb-3 h-8 w-8 text-[#E8C589]/50" />
                          )}
                          <span className="text-[11px] tracking-[0.22em] text-[#A69B8D] uppercase">
                            Frame Ready for Your Photograph
                          </span>
                        </div>
                      )}
                      {item.isPlaceholder && (
                        <span className="absolute top-3 right-3 rounded-full border border-[#E8C589]/35 bg-[#09080A]/80 px-2.5 py-0.5 text-[10px] tracking-[0.18em] text-[#E8C589] uppercase">
                          Curator Draft
                        </span>
                      )}
                    </div>

                    <div className="p-6">
                      {item.subtitle && (
                        <p className="mb-1.5 text-[11px] tracking-[0.2em] text-[#E8C589]/80 uppercase">
                          {item.subtitle}
                        </p>
                      )}
                      <h3 className="font-serif-museum text-2xl text-[#F7F1E5]">
                        {item.title}
                      </h3>
                      <p className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-[#A69B8D]">
                        {item.story}
                      </p>
                      <span className="mt-4 inline-block text-xs tracking-[0.16em] text-[#E8C589] uppercase opacity-80 group-hover:opacity-100">
                        Inspect Plaque →
                      </span>
                    </div>
                  </motion.article>
                ))}
              </div>
            )}

            {roomExhibits.length === 0 && !isLittleThings && !isUnfinished && (
              <div className="museum-frame mx-auto max-w-xl rounded-2xl bg-[#121015]/80 p-10 text-center backdrop-blur-xl">
                <Sparkles className="mx-auto mb-3 h-7 w-7 text-[#E8C589]/70" />
                <p className="font-serif-museum text-2xl text-[#F7F1E5]">
                  This gallery pedestal awaits your memories.
                </p>
                <p className="mt-2 text-sm text-[#A69B8D]">{room.curatorPrompt}</p>
                <button
                  onClick={onOpenCurator}
                  className="mt-6 rounded-full border border-[#E8C589]/40 bg-[#E8C589]/10 px-5 py-2 text-xs tracking-[0.18em] text-[#E8C589] uppercase transition hover:bg-[#E8C589]/20"
                >
                  Open Curator Studio
                </button>
              </div>
            )}
          </section>
        )}

        {/* ROOM 07 — THE UNFINISHED STORY */}
        {isUnfinished && (
          <section className="mt-12 space-y-10">
            <div className="grid gap-6 md:grid-cols-3">
              {[
                'The Year Ahead Together',
                'Promises Waiting to Be Kept',
                'Adventures Not Yet Photographed',
              ].map((pedestal, i) => (
                <div
                  key={pedestal}
                  className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#E8C589]/30 bg-[#141218]/65 p-8 text-center backdrop-blur-xl"
                >
                  <span className="mb-3 text-[11px] tracking-[0.28em] text-[#E8C589]/70 uppercase">
                    Empty Pedestal 0{i + 1}
                  </span>
                  <h3 className="font-serif-museum text-2xl text-[#F7F1E5]/90">
                    {pedestal}
                  </h3>
                  <p className="mt-2 text-xs text-[#A69B8D]">
                    Reserved for memories we haven&apos;t created yet.
                  </p>
                </div>
              ))}
            </div>

            <div className="museum-frame rounded-2xl bg-[#121015]/85 p-7 backdrop-blur-xl sm:p-10">
              <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs tracking-[0.24em] text-[#E8C589] uppercase">
                    Living Keepsake Ledger
                  </p>
                  <h2 className="font-serif-museum mt-1 text-3xl text-[#F7F1E5]">
                    Add a Wish or Future Memory
                  </h2>
                </div>
                {user && (
                  <span className="rounded-full border border-[#E8C589]/30 px-3 py-1 text-xs text-[#E8C589]">
                    Signed in as {user.displayName || user.email}
                  </span>
                )}
              </div>

              {authPopupError && (
                <div className="mb-5 rounded-xl border border-[#C96A6B]/40 bg-[#C96A6B]/10 p-4 text-sm text-[#F7F1E5]">
                  <p>{authPopupError}</p>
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

              <form onSubmit={handleSaveKeepsake} className="grid gap-4 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  placeholder="Title of this promise or future memory..."
                  className="rounded-xl border border-[#E8C589]/25 bg-[#09080A]/80 px-4 py-3 text-sm text-[#F7F1E5] placeholder:text-[#A69B8D]/60 focus:border-[#E8C589] focus:outline-none"
                />
                <input
                  type="text"
                  maxLength={32}
                  value={noteYear}
                  onChange={(e) => setNoteYear(e.target.value)}
                  placeholder="Target Year (e.g. 2027)"
                  className="rounded-xl border border-[#E8C589]/25 bg-[#09080A]/80 px-4 py-3 text-sm text-[#F7F1E5] placeholder:text-[#A69B8D]/60 focus:border-[#E8C589] focus:outline-none"
                />
                <textarea
                  required
                  maxLength={2000}
                  rows={3}
                  value={noteMessage}
                  onChange={(e) => setNoteMessage(e.target.value)}
                  placeholder="Write a future chapter, a quiet promise, or something you want us to remember..."
                  className="sm:col-span-2 rounded-xl border border-[#E8C589]/25 bg-[#09080A]/80 px-4 py-3 text-sm text-[#F7F1E5] placeholder:text-[#A69B8D]/60 focus:border-[#E8C589] focus:outline-none"
                />
                <div className="sm:col-span-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={savingNote}
                    className="inline-flex items-center gap-2 rounded-full bg-[#E8C589] px-6 py-2.5 text-xs font-semibold tracking-[0.18em] text-[#09080A] uppercase transition hover:bg-[#f2d6a3] disabled:opacity-50"
                  >
                    <Feather className="h-3.5 w-3.5" />
                    {savingNote
                      ? 'Preserving...'
                      : user
                      ? 'Place in Unfinished Room'
                      : 'Sign in with Google & Save'}
                  </button>
                </div>
              </form>

              {notes.length > 0 && (
                <div className="mt-8 grid gap-4 sm:grid-cols-2">
                  {notes.map((n) => (
                    <div
                      key={n.id}
                      className="rounded-xl border border-[#E8C589]/20 bg-[#09080A]/75 p-5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[10px] tracking-[0.2em] text-[#E8C589] uppercase">
                            {n.targetYear || 'Future'}
                          </span>
                          <h4 className="font-serif-museum text-xl text-[#F7F1E5]">
                            {n.title}
                          </h4>
                        </div>
                        <button
                          onClick={() => handleDeleteNote(n.id)}
                          className="text-xs text-[#A69B8D] hover:text-[#C96A6B]"
                        >
                          Remove
                        </button>
                      </div>
                      <p className="mt-2 text-sm leading-relaxed text-[#A69B8D]">
                        {n.message}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* Subtle Curator Shortcut */}
        <div className="mt-12 flex justify-center">
          <button
            onClick={onOpenCurator}
            className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#121015]/60 px-4 py-2 text-xs tracking-[0.15em] text-[#A69B8D] uppercase backdrop-blur-md transition hover:border-[#E8C589]/40 hover:text-[#E8C589]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Memory to This Room
          </button>
        </div>
      </div>

      {/* Exhibit Detail Lightbox */}
      <AnimatePresence>
        {selectedFrame && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedFrame(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="museum-frame relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-[#121015] p-6 sm:p-8"
            >
              <button
                onClick={() => setSelectedFrame(null)}
                aria-label="Close exhibit detail"
                className="absolute top-5 right-5 rounded-full border border-white/15 p-2 text-[#A69B8D] hover:text-[#F7F1E5]"
              >
                <X className="h-4 w-4" />
              </button>

              {selectedFrame.imageData && (
                <div className="mb-6 overflow-hidden rounded-xl border border-[#E8C589]/25 bg-black">
                  <img
                    src={selectedFrame.imageData}
                    alt={selectedFrame.title}
                    className="max-h-[52vh] w-full object-contain"
                  />
                </div>
              )}

              {selectedFrame.subtitle && (
                <p className="text-xs tracking-[0.22em] text-[#E8C589] uppercase">
                  {selectedFrame.subtitle}
                </p>
              )}
              <h3 className="font-serif-museum mt-2 text-3xl text-[#F7F1E5]">
                {selectedFrame.title}
              </h3>
              <p className="mt-4 whitespace-pre-line text-base leading-relaxed text-[#F7F1E5]/85">
                {selectedFrame.story}
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Cinema Projection Lightbox (Room 02) */}
      <AnimatePresence>
        {cinemaIndex !== null && photoExhibits[cinemaIndex] && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#050407]/95 p-6 backdrop-blur-xl"
          >
            <button
              onClick={() => setCinemaIndex(null)}
              className="absolute top-6 right-6 rounded-full border border-white/15 p-2.5 text-[#A69B8D] hover:text-[#F7F1E5]"
            >
              <X className="h-5 w-5" />
            </button>

            <motion.div
              key={photoExhibits[cinemaIndex].id}
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6 }}
              className="max-w-4xl text-center"
            >
              <img
                src={photoExhibits[cinemaIndex].imageData}
                alt={photoExhibits[cinemaIndex].title}
                className="mx-auto max-h-[62vh] rounded-2xl border border-[#E8C589]/30 object-contain shadow-2xl"
              />
              <p className="mt-5 text-xs tracking-[0.25em] text-[#E8C589] uppercase">
                {photoExhibits[cinemaIndex].subtitle ||
                  `Frame ${cinemaIndex + 1} of ${photoExhibits.length}`}
              </p>
              <h3 className="font-serif-museum mt-1 text-3xl text-[#F7F1E5]">
                {photoExhibits[cinemaIndex].title}
              </h3>
              <p className="mx-auto mt-2 max-w-xl text-sm text-[#A69B8D]">
                {photoExhibits[cinemaIndex].story}
              </p>
            </motion.div>

            <div className="mt-8 flex items-center gap-4">
              <button
                onClick={() =>
                  setCinemaIndex(
                    (cinemaIndex - 1 + photoExhibits.length) % photoExhibits.length
                  )
                }
                className="rounded-full border border-[#E8C589]/30 p-3 text-[#E8C589] hover:bg-[#E8C589]/10"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <span className="text-xs tracking-[0.2em] text-[#A69B8D]">
                {cinemaIndex + 1} / {photoExhibits.length}
              </span>
              <button
                onClick={() => setCinemaIndex((cinemaIndex + 1) % photoExhibits.length)}
                className="rounded-full border border-[#E8C589]/30 p-3 text-[#E8C589] hover:bg-[#E8C589]/10"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Time Capsule Modal */}
      <AnimatePresence>
        {openCapsule && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpenCapsule(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="parchment-letter museum-frame relative w-full max-w-2xl rounded-2xl p-8 sm:p-12"
            >
              <button
                onClick={() => setOpenCapsule(null)}
                className="absolute top-5 right-5 rounded-full border border-white/15 p-2 text-[#A69B8D] hover:text-[#F7F1E5]"
              >
                <X className="h-4 w-4" />
              </button>
              <p className="text-xs tracking-[0.25em] text-[#E8C589] uppercase">
                Unlocked {openCapsule.unlockDate}
              </p>
              <h3 className="font-serif-museum mt-2 text-3xl text-[#F7F1E5]">
                {openCapsule.title}
              </h3>
              <div className="my-6 h-px bg-[#E8C589]/25" />
              <p className="whitespace-pre-line text-base leading-relaxed text-[#F7F1E5]/90">
                {openCapsule.message}
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
