import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Compass,
  Lock,
  Settings,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ExhibitItem,
  ROOMS,
  RoomId,
  TimeCapsule,
} from './data/museumContent';
import { EntranceCanvas } from './components/EntranceCanvas';
import { CentralHall3D } from './components/CentralHall3D';
import { RoomGallery } from './components/RoomGallery';
import { SecretExhibition } from './components/SecretExhibition';
import { AdminDashboard } from './components/AdminDashboard';
import { museumAudio } from './utils/ambientSound';

type MuseumView =
  | { kind: 'entrance' }
  | { kind: 'hall' }
  | { kind: 'room'; roomId: RoomId }
  | { kind: 'secret' }
  | { kind: 'admin' };

export function App() {
  const [view, setView] = useState<MuseumView>({ kind: 'entrance' });
  const [exhibits, setExhibits] = useState<ExhibitItem[]>([]);
  const [capsules, setCapsules] = useState<TimeCapsule[]>([]);
  const [editionLabel, setEditionLabel] = useState('2027 Edition');
  const [recipientName, setRecipientName] = useState('Maroua');
  const [soundOn, setSoundOn] = useState(false);

  const loadMuseum = useCallback(async () => {
    try {
      const res = await fetch('/api/museum');
      if (!res.ok) return;
      const data = await res.json();
      setExhibits(data.exhibits || []);
      setCapsules(data.capsules || []);
      if (data.editionLabel) setEditionLabel(data.editionLabel);
      if (data.recipientName) setRecipientName(data.recipientName);
    } catch {
      // Keep UI responsive even during brief offline states
    }
  }, []);

  useEffect(() => {
    loadMuseum();
  }, [loadMuseum]);

  const toggleSound = () => {
    const active = museumAudio.toggle();
    setSoundOn(active);
  };

  const enterMuseum = () => {
    if (!soundOn) {
      museumAudio.start();
      setSoundOn(true);
    }
    setView({ kind: 'hall' });
  };

  return (
    <div className="min-h-screen bg-[#09080A] text-[#F7F1E5]">
      {/* Persistent Floating Museum Header (hidden on Entrance) */}
      {view.kind !== 'entrance' && (
        <nav className="fixed inset-x-0 top-0 z-40 border-b border-[#E8C589]/15 bg-[#09080A]/80 backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-8">
            <button
              onClick={() => setView({ kind: 'hall' })}
              className="flex items-center gap-3 text-left"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E8C589]/40 bg-[#E8C589]/10 font-serif-museum text-sm text-[#E8C589]">
                M
              </span>
              <div>
                <p className="font-serif-museum text-base tracking-[0.14em] text-[#F7F1E5] uppercase sm:text-lg">
                  The Museum of Us
                </p>
                <p className="text-[10px] tracking-[0.22em] text-[#E8C589]/80 uppercase">
                  {editionLabel} · For {recipientName}
                </p>
              </div>
            </button>

            <div className="flex items-center gap-2 sm:gap-3">
              <button
                onClick={() => setView({ kind: 'hall' })}
                className={`hidden items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs tracking-[0.15em] uppercase transition sm:inline-flex ${
                  view.kind === 'hall'
                    ? 'bg-[#E8C589] font-semibold text-[#09080A]'
                    : 'border border-white/10 text-[#A69B8D] hover:text-[#F7F1E5]'
                }`}
              >
                <Compass className="h-3.5 w-3.5" />
                Hall
              </button>

              <button
                onClick={() => setView({ kind: 'secret' })}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs tracking-[0.15em] uppercase transition ${
                  view.kind === 'secret'
                    ? 'bg-[#C96A6B] font-semibold text-[#09080A]'
                    : 'border border-[#C96A6B]/40 text-[#C96A6B] hover:bg-[#C96A6B]/10'
                }`}
              >
                <Lock className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Secret Vault</span>
              </button>

              <button
                onClick={() => setView({ kind: 'admin' })}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs tracking-[0.15em] uppercase transition ${
                  view.kind === 'admin'
                    ? 'bg-[#E8C589] font-semibold text-[#09080A]'
                    : 'border border-white/10 text-[#A69B8D] hover:text-[#F7F1E5]'
                }`}
              >
                <Settings className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Curator</span>
              </button>

              <button
                onClick={toggleSound}
                aria-label={soundOn ? 'Mute ambient audio' : 'Play ambient audio'}
                className="rounded-full border border-white/10 p-2 text-[#E8C589] hover:border-[#E8C589]/40"
              >
                {soundOn ? (
                  <Volume2 className="h-4 w-4" />
                ) : (
                  <VolumeX className="h-4 w-4 text-[#A69B8D]" />
                )}
              </button>
            </div>
          </div>
        </nav>
      )}

      <AnimatePresence mode="wait">
        {/* 1. CINEMATIC ENTRANCE */}
        {view.kind === 'entrance' && (
          <motion.main
            key="entrance"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.6 } }}
            className="museum-spotlight relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-6 text-center"
          >
            <EntranceCanvas />

            <div className="relative z-10 mx-auto max-w-3xl">
              <motion.p
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2, duration: 0.8 }}
                className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#E8C589]/35 bg-[#121015]/75 px-4 py-1.5 text-[11px] tracking-[0.3em] text-[#E8C589] uppercase backdrop-blur-md"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Private Exhibition · {editionLabel}
              </motion.p>

              <motion.h1
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.45, duration: 0.9 }}
                className="font-serif-museum text-5xl font-light tracking-[0.12em] text-[#F7F1E5] uppercase sm:text-7xl"
              >
                The Museum of Us
              </motion.h1>

              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.8, duration: 1 }}
                className="font-serif-museum mx-auto mt-7 max-w-2xl text-2xl italic leading-relaxed text-[#E8C589] sm:text-3xl"
              >
                &ldquo;Some stories deserve more than memories. They deserve a
                museum.&rdquo;
              </motion.p>

              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 1.05, duration: 0.9 }}
                className="mt-4 text-xs tracking-[0.25em] text-[#A69B8D] uppercase"
              >
                Curated for {recipientName}
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 1.25, duration: 0.8 }}
                className="mt-12 flex flex-col items-center gap-4"
              >
                <button
                  onClick={enterMuseum}
                  className="group relative overflow-hidden rounded-full border border-[#E8C589] bg-[#E8C589]/10 px-10 py-4 text-xs font-semibold tracking-[0.3em] text-[#E8C589] uppercase shadow-[0_0_40px_rgba(232,197,137,0.2)] transition duration-300 hover:bg-[#E8C589] hover:text-[#09080A]"
                >
                  Enter the Museum
                </button>
              </motion.div>
            </div>
          </motion.main>
        )}

        {/* 2. CENTRAL HALL WITH SEVEN DOORS */}
        {view.kind === 'hall' && (
          <motion.main
            key="hall"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="museum-spotlight min-h-screen px-4 pt-22 pb-16 sm:px-8"
          >
            <div className="mx-auto max-w-7xl space-y-8">
              <div className="text-center">
                <p className="text-[11px] tracking-[0.3em] text-[#E8C589] uppercase">
                  The Central Rotunda
                </p>
                <h1 className="font-serif-museum mt-2 text-3xl font-light text-[#F7F1E5] sm:text-5xl">
                  Seven Doors, One Love Story
                </h1>
                <p className="mx-auto mt-2 max-w-xl text-sm text-[#A69B8D]">
                  Explore the 3D gallery hall or choose any exhibition door below to step
                  inside.
                </p>
              </div>

              {/* Interactive 3D Hall */}
              <div className="h-[66vh] min-h-[460px] w-full sm:h-[74vh]">
                <CentralHall3D
                  exhibits={exhibits}
                  onSelectRoom={(roomId) => setView({ kind: 'room', roomId })}
                  onOpenSecret={() => setView({ kind: 'secret' })}
                />
              </div>

              {/* Architectural Seven-Door Directory */}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {ROOMS.map((room) => (
                  <button
                    key={room.id}
                    onClick={() => setView({ kind: 'room', roomId: room.id })}
                    className="museum-frame group flex flex-col justify-between rounded-2xl bg-[#121015]/85 p-5 text-left transition duration-300 hover:-translate-y-1 hover:border-[#E8C589]/65"
                  >
                    <div>
                      <div className="mb-3 flex items-center justify-between">
                        <span className="font-serif-museum text-xs tracking-[0.25em] text-[#E8C589]">
                          DOOR {room.number}
                        </span>
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: room.accentColor }}
                        />
                      </div>
                      <h2 className="font-serif-museum text-2xl text-[#F7F1E5] group-hover:text-[#E8C589]">
                        {room.title}
                      </h2>
                      <p
                        className={`mt-1 text-xs ${
                          room.id === 'room-03'
                            ? 'font-arabic-poem text-base text-[#E8C589]/90'
                            : 'text-[#A69B8D]'
                        }`}
                        dir={room.id === 'room-03' ? 'rtl' : 'ltr'}
                      >
                        {room.subtitle}
                      </p>
                    </div>
                    <span className="mt-4 text-[11px] tracking-[0.2em] text-[#E8C589]/75 uppercase group-hover:text-[#E8C589]">
                      Open Door →
                    </span>
                  </button>
                ))}

                {/* Secret Exhibition Vault Card */}
                <button
                  onClick={() => setView({ kind: 'secret' })}
                  className="group flex flex-col justify-between rounded-2xl border border-[#C96A6B]/40 bg-gradient-to-br from-[#191015] to-[#100b0f] p-5 text-left shadow-xl transition duration-300 hover:-translate-y-1 hover:border-[#C96A6B]"
                >
                  <div>
                    <div className="mb-3 flex items-center justify-between">
                      <span className="font-serif-museum text-xs tracking-[0.25em] text-[#C96A6B]">
                        PRIVATE VAULT
                      </span>
                      <Lock className="h-3.5 w-3.5 text-[#C96A6B]" />
                    </div>
                    <h2 className="font-serif-museum text-2xl text-[#F7F1E5]">
                      Secret Exhibition
                    </h2>
                    <p className="mt-1 text-xs text-[#A69B8D]">
                      Protected by a key only you know.
                    </p>
                  </div>
                  <span className="mt-4 text-[11px] tracking-[0.2em] text-[#C96A6B] uppercase">
                    Unlock Vault →
                  </span>
                </button>
              </div>
            </div>
          </motion.main>
        )}

        {/* 3. INDIVIDUAL ROOM VIEW */}
        {view.kind === 'room' && (
          <RoomGallery
            key={view.roomId}
            roomId={view.roomId}
            exhibits={exhibits}
            capsules={capsules}
            onBackToHall={() => setView({ kind: 'hall' })}
            onNavigateRoom={(roomId) => setView({ kind: 'room', roomId })}
            onOpenCurator={() => setView({ kind: 'admin' })}
          />
        )}

        {/* 4. SECRET EXHIBITION */}
        {view.kind === 'secret' && (
          <SecretExhibition
            key="secret"
            onBackToHall={() => setView({ kind: 'hall' })}
            onOpenCurator={() => setView({ kind: 'admin' })}
          />
        )}

        {/* 5. ADMIN CURATOR STUDIO */}
        {view.kind === 'admin' && (
          <AdminDashboard
            key="admin"
            onBackToMuseum={() => setView({ kind: 'hall' })}
            onDataUpdated={loadMuseum}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

export default App;
