import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  Delete,
  Film,
  Gift,
  Heart,
  KeyRound,
  Lock,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  ExhibitItem,
  SECRET_POEM_CONTENT,
  SecretExhibitionPayload,
} from '../data/museumContent';
import { EntranceCanvas } from './EntranceCanvas';

interface SecretExhibitionProps {
  onBackToHall: () => void;
  onOpenCurator: () => void;
}

function getEmbedUrl(rawUrl: string): { type: 'iframe' | 'video'; src: string } | null {
  const url = rawUrl.trim();
  if (!url) return null;

  const driveMatch = url.match(/drive\.google\.com\/file\/d\/([^/]+)/);
  if (driveMatch) {
    return {
      type: 'iframe',
      src: `https://drive.google.com/file/d/${driveMatch[1]}/preview`,
    };
  }

  const ytMatch = url.match(
    /(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{6,})/
  );
  if (ytMatch) {
    return {
      type: 'iframe',
      src: `https://www.youtube.com/embed/${ytMatch[1]}`,
    };
  }

  return { type: 'video', src: url };
}

export function SecretExhibition({
  onBackToHall,
  onOpenCurator,
}: SecretExhibitionProps) {
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [unlocking, setUnlocking] = useState(false);
  const [secretData, setSecretData] = useState<Omit<
    SecretExhibitionPayload,
    'poemTitle' | 'poemSubtitle' | 'poemVerses' | 'poemSignature' | 'videoRevealLead'
  > | null>(null);

  const [revealedLines, setRevealedLines] = useState(0);
  const [poemRunKey, setPoemRunKey] = useState(0);
  const [showRestOfVault, setShowRestOfVault] = useState(false);
  const [surpriseOpened, setSurpriseOpened] = useState(false);
  const [activePhoto, setActivePhoto] = useState<ExhibitItem | null>(null);

  useEffect(() => {
    fetch('/api/secret/content', { credentials: 'include' })
      .then(async (res) => {
        if (res.ok) {
          const data = await res.json();
          if (data.unlocked && data.secret) {
            setSecretData(data.secret);
          }
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!secretData) return;
    setRevealedLines(0);
    setShowRestOfVault(false);
    const total = SECRET_POEM_CONTENT.verses.length;
    const timer = window.setInterval(() => {
      setRevealedLines((prev) => {
        if (prev + 1 >= total) {
          window.clearInterval(timer);
          window.setTimeout(() => setShowRestOfVault(true), 700);
          return total;
        }
        return prev + 1;
      });
    }, 380);
    return () => window.clearInterval(timer);
  }, [secretData, poemRunKey]);

  const handleUnlock = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!passcode) return;
    setError('');
    setUnlocking(true);
    try {
      const res = await fetch('/api/secret/unlock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ passcode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Incorrect vault key.');
        return;
      }
      setSecretData(data.secret);
      setPasscode('');
    } catch {
      setError('Unable to reach the vault right now.');
    } finally {
      setUnlocking(false);
    }
  };

  if (loading) {
    return (
      <div className="museum-spotlight flex min-h-screen items-center justify-center">
        <p className="font-serif-museum text-xl text-[#E8C589]">
          Verifying vault seal...
        </p>
      </div>
    );
  }

  // LOCKED VAULT VIEW WITH BRASS KEYPAD
  if (!secretData) {
    const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="museum-spotlight relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-4 pt-20 pb-16"
      >
        <div className="pointer-events-none fixed inset-0 opacity-50">
          <EntranceCanvas />
        </div>

        <div className="museum-frame relative z-10 w-full max-w-md rounded-3xl bg-[#121015]/90 p-7 text-center backdrop-blur-xl sm:p-10">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full border border-[#C96A6B]/45 bg-[#C96A6B]/10">
            <Lock className="h-6 w-6 text-[#C96A6B]" />
          </div>
          <p className="text-[11px] tracking-[0.3em] text-[#C96A6B] uppercase">
            Private Vault · For Maroua Only
          </p>
          <h1 className="font-serif-museum mt-2 text-4xl font-light text-[#F7F1E5]">
            The Secret Exhibition
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-[#A69B8D]">
            Beyond this door lies a poem written for your heart, a voice you love,
            our most treasured frames, and one final surprise.
          </p>

          <form onSubmit={handleUnlock} className="mt-6 space-y-4">
            <div className="relative">
              <KeyRound className="absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#E8C589]/70" />
              <input
                type="password"
                inputMode="numeric"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Enter the secret key..."
                className="w-full rounded-full border border-[#E8C589]/35 bg-[#09080A] py-3 pr-4 pl-11 text-center text-lg tracking-[0.35em] text-[#F7F1E5] placeholder:text-sm placeholder:tracking-normal placeholder:text-[#A69B8D]/60 focus:border-[#E8C589] focus:outline-none"
              />
            </div>

            {/* Tactile Brass Vault Keypad */}
            <div className="mx-auto grid max-w-[260px] grid-cols-3 gap-2.5 pt-1">
              {digits.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setPasscode((p) => (p.length < 16 ? p + d : p))}
                  className="flex h-12 items-center justify-center rounded-xl border border-[#E8C589]/25 bg-[#09080A]/80 font-serif-museum text-xl text-[#F7F1E5] transition hover:border-[#E8C589] hover:bg-[#E8C589]/10 active:scale-95"
                >
                  {d}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setPasscode('')}
                className="flex h-12 items-center justify-center rounded-xl border border-white/10 bg-[#09080A]/60 text-[11px] tracking-[0.12em] text-[#A69B8D] uppercase hover:text-[#F7F1E5]"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => setPasscode((p) => (p.length < 16 ? p + '0' : p))}
                className="flex h-12 items-center justify-center rounded-xl border border-[#E8C589]/25 bg-[#09080A]/80 font-serif-museum text-xl text-[#F7F1E5] transition hover:border-[#E8C589] hover:bg-[#E8C589]/10 active:scale-95"
              >
                0
              </button>
              <button
                type="button"
                aria-label="Backspace"
                onClick={() => setPasscode((p) => p.slice(0, -1))}
                className="flex h-12 items-center justify-center rounded-xl border border-white/10 bg-[#09080A]/60 text-[#A69B8D] hover:text-[#F7F1E5]"
              >
                <Delete className="h-4 w-4" />
              </button>
            </div>

            {error && <p className="text-xs text-[#C96A6B]">{error}</p>}

            <button
              type="submit"
              disabled={unlocking || !passcode}
              className="w-full rounded-full bg-gradient-to-r from-[#E8C589] to-[#C9A86A] py-3.5 text-xs font-semibold tracking-[0.22em] text-[#09080A] uppercase transition hover:brightness-110 disabled:opacity-50"
            >
              {unlocking ? 'Opening Vault...' : 'Unlock Secret Exhibition'}
            </button>
          </form>

          <button
            onClick={onBackToHall}
            className="mt-6 inline-flex items-center gap-2 text-xs tracking-[0.18em] text-[#A69B8D] uppercase hover:text-[#F7F1E5]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Return to Central Hall
          </button>
        </div>
      </motion.div>
    );
  }

  const videoSource = getEmbedUrl(secretData.videoUrl);

  // UNLOCKED SECRET EXHIBITION VIEW
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="museum-spotlight relative min-h-screen overflow-hidden px-4 pt-24 pb-28 sm:px-8"
    >
      <div className="pointer-events-none fixed inset-0 opacity-45">
        <EntranceCanvas />
      </div>

      <div className="relative z-10 mx-auto max-w-4xl space-y-16">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <button
            onClick={onBackToHall}
            className="inline-flex items-center gap-2 rounded-full border border-[#E8C589]/30 bg-[#121015]/80 px-4 py-2 text-xs tracking-[0.18em] text-[#E8C589] uppercase backdrop-blur-md transition hover:bg-[#E8C589]/10"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Central Hall
          </button>

          <div className="flex items-center gap-4">
            <button
              onClick={() => setPoemRunKey((k) => k + 1)}
              className="inline-flex items-center gap-1.5 text-xs tracking-[0.15em] text-[#A69B8D] hover:text-[#E8C589]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Replay Poem
            </button>
            <button
              onClick={() => {
                setRevealedLines(SECRET_POEM_CONTENT.verses.length);
                setShowRestOfVault(true);
              }}
              className="text-xs tracking-[0.15em] text-[#A69B8D] underline-offset-4 hover:text-[#E8C589] hover:underline"
            >
              {showRestOfVault ? 'Vault Fully Revealed' : 'Reveal All'}
            </button>
          </div>
        </div>

        {/* PART 1: ILLUMINATED ARABIC POEM MANUSCRIPT */}
        <section
          dir="rtl"
          className="parchment-letter museum-frame relative overflow-hidden rounded-3xl p-8 text-center sm:p-14"
        >
          <div className="pointer-events-none absolute inset-0 m-3 rounded-2xl border border-[#E8C589]/15" />
          <p className="font-arabic-poem text-sm text-[#E8C589]/80">
            مخطوطة خاصة · الغرفة السرية
          </p>
          <h1 className="font-arabic-display mt-3 text-4xl font-bold text-[#E8C589] sm:text-6xl">
            {SECRET_POEM_CONTENT.title}
          </h1>
          <p className="font-arabic-poem mt-2 text-lg text-[#A69B8D] sm:text-xl">
            {SECRET_POEM_CONTENT.subtitle}
          </p>

          <div className="mx-auto my-8 h-px w-36 bg-gradient-to-r from-transparent via-[#E8C589]/60 to-transparent" />

          <div className="space-y-2.5">
            {SECRET_POEM_CONTENT.verses.slice(0, revealedLines).map((line, i) => (
              <motion.p
                key={`${poemRunKey}-${i}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45 }}
                className={`font-arabic-poem text-xl sm:text-2xl ${
                  i >= SECRET_POEM_CONTENT.verses.length - 2
                    ? 'font-semibold text-[#E8C589]'
                    : 'text-[#F7F1E5]'
                }`}
              >
                {line}
              </motion.p>
            ))}
          </div>

          {revealedLines >= SECRET_POEM_CONTENT.verses.length && (
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3 }}
              className="font-arabic-poem mt-8 text-base italic text-[#E8C589]/85"
            >
              {SECRET_POEM_CONTENT.signature}
            </motion.p>
          )}
        </section>

        {/* PART 2: TRANSITION PHRASE + VIDEO MESSAGE + PICTURES + LETTER + FINAL SURPRISE */}
        <AnimatePresence>
          {showRestOfVault && (
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8 }}
              className="space-y-16"
            >
              <div dir="rtl" className="py-4 text-center">
                <Sparkles className="mx-auto mb-3 h-5 w-5 text-[#E8C589]" />
                <p className="font-arabic-display text-2xl text-[#E8C589] sm:text-4xl">
                  {SECRET_POEM_CONTENT.videoRevealLead}
                </p>
              </div>

              {/* Video Message Theater */}
              <section className="museum-frame overflow-hidden rounded-3xl bg-[#121015]/90 p-6 backdrop-blur-xl sm:p-10">
                <div className="mb-5 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-[11px] tracking-[0.25em] text-[#E8C589] uppercase">
                      Private Screening Room
                    </p>
                    <h2 className="font-serif-museum mt-1 text-3xl text-[#F7F1E5]">
                      A Message in My Voice
                    </h2>
                  </div>
                  <Film className="h-6 w-6 text-[#E8C589]/70" />
                </div>

                {videoSource ? (
                  <div className="overflow-hidden rounded-2xl border border-[#E8C589]/25 bg-black">
                    {videoSource.type === 'iframe' ? (
                      <iframe
                        src={videoSource.src}
                        title="Personal Video Message for Maroua"
                        allow="autoplay; fullscreen"
                        className="aspect-video w-full"
                      />
                    ) : (
                      <video
                        src={videoSource.src}
                        controls
                        playsInline
                        className="aspect-video w-full"
                      />
                    )}
                  </div>
                ) : (
                  <div className="flex aspect-video flex-col items-center justify-center rounded-2xl border border-dashed border-[#E8C589]/35 bg-[#09080A]/80 p-8 text-center">
                    <Film className="mb-4 h-10 w-10 text-[#E8C589]/65" />
                    <p className="font-serif-museum text-2xl text-[#F7F1E5]">
                      Private Film Reel Reserved
                    </p>
                    <p className="mt-2 max-w-md text-sm text-[#A69B8D]">
                      This screening stage is ready for your personal video recording.
                      Attach your video link in the Curator Studio whenever you are ready.
                    </p>
                    <button
                      onClick={onOpenCurator}
                      className="mt-6 rounded-full border border-[#E8C589]/40 bg-[#E8C589]/10 px-5 py-2 text-xs tracking-[0.18em] text-[#E8C589] uppercase hover:bg-[#E8C589]/20"
                    >
                      Attach Video in Curator Studio
                    </button>
                  </div>
                )}

                {secretData.videoCaption && (
                  <p className="mt-4 text-center text-sm italic text-[#A69B8D]">
                    {secretData.videoCaption}
                  </p>
                )}
              </section>

              {/* Most Meaningful Pictures */}
              <section className="space-y-6">
                <div className="text-center">
                  <p className="text-[11px] tracking-[0.26em] text-[#E8C589] uppercase">
                    Private Collection
                  </p>
                  <h2 className="font-serif-museum mt-1 text-3xl text-[#F7F1E5]">
                    Our Most Meaningful Photographs
                  </h2>
                </div>

                {secretData.exhibits.length > 0 ? (
                  <div className="grid gap-6 sm:grid-cols-2">
                    {secretData.exhibits.map((pic) => (
                      <div
                        key={pic.id}
                        onClick={() => setActivePhoto(pic)}
                        className="museum-frame cursor-pointer overflow-hidden rounded-2xl bg-[#121015]/85 transition hover:border-[#E8C589]/60"
                      >
                        {pic.imageData && (
                          <img
                            src={pic.imageData}
                            alt={pic.title}
                            className="aspect-[4/3] w-full object-cover"
                          />
                        )}
                        <div className="p-5">
                          <h3 className="font-serif-museum text-2xl text-[#F7F1E5]">
                            {pic.title}
                          </h3>
                          <p className="mt-2 text-sm text-[#A69B8D]">{pic.story}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="museum-frame rounded-2xl bg-[#121015]/75 p-8 text-center">
                    <p className="text-sm text-[#A69B8D]">
                      Assign your most treasured private photographs to{' '}
                      <span className="text-[#E8C589]">Secret Exhibition</span> inside
                      the Curator Studio.
                    </p>
                  </div>
                )}
              </section>

              {/* Personal Handwritten Letter */}
              <section className="parchment-letter museum-frame rounded-3xl p-8 sm:p-12">
                <p className="text-[11px] tracking-[0.28em] text-[#E8C589] uppercase">
                  Handwritten Archival Letter
                </p>
                <h2 className="font-serif-museum mt-2 text-3xl italic text-[#F7F1E5] sm:text-4xl">
                  {secretData.letterTitle}
                </h2>
                <div className="my-6 h-px bg-[#E8C589]/25" />
                <p className="font-serif-museum whitespace-pre-line text-xl leading-relaxed text-[#F7F1E5]/95 sm:text-2xl">
                  {secretData.letterBody}
                </p>
              </section>

              {/* One Final Surprise */}
              <section className="museum-frame rounded-3xl bg-gradient-to-b from-[#1a1216] to-[#100d12] p-8 text-center sm:p-12">
                <Gift className="mx-auto mb-4 h-8 w-8 text-[#C96A6B]" />
                <p className="text-[11px] tracking-[0.28em] text-[#E8C589] uppercase">
                  The Final Keepsake
                </p>
                <h2 className="font-serif-museum mt-2 text-3xl text-[#F7F1E5]">
                  {secretData.finalSurpriseTitle}
                </h2>

                {!surpriseOpened ? (
                  <button
                    onClick={() => setSurpriseOpened(true)}
                    className="mt-6 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#C96A6B] to-[#E8C589] px-7 py-3 text-xs font-semibold tracking-[0.22em] text-[#09080A] uppercase transition hover:brightness-110"
                  >
                    <Heart className="h-4 w-4" />
                    Break the Wax Seal
                  </button>
                ) : (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="mx-auto mt-6 max-w-xl rounded-2xl border border-[#E8C589]/35 bg-[#09080A]/75 p-7"
                  >
                    <p className="font-serif-museum whitespace-pre-line text-xl leading-relaxed text-[#F7F1E5]">
                      {secretData.finalSurpriseBody}
                    </p>
                  </motion.div>
                )}
              </section>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {activePhoto && (
        <div
          onClick={() => setActivePhoto(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="museum-frame max-w-2xl rounded-2xl bg-[#121015] p-6"
          >
            {activePhoto.imageData && (
              <img
                src={activePhoto.imageData}
                alt={activePhoto.title}
                className="max-h-[60vh] w-full rounded-xl object-contain"
              />
            )}
            <h3 className="font-serif-museum mt-4 text-2xl text-[#F7F1E5]">
              {activePhoto.title}
            </h3>
            <p className="mt-2 text-sm text-[#A69B8D]">{activePhoto.story}</p>
          </div>
        </div>
      )}
    </motion.div>
  );
}
