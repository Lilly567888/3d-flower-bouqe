import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Eye,
  EyeOff,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  Wind,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { ExperiencePhase, GardenSettings } from '../types/garden';

interface ExperienceOverlayProps {
  phase: ExperiencePhase;
  sceneReady: boolean;
  settings: GardenSettings;
  sparkleCount: number;
  onStartBloom: () => void;
  onOpenSurprise: () => void;
  onReplay: () => void;
  onUpdateSettings: (patch: Partial<GardenSettings>) => void;
}

const FRIENDSHIP_LINES = [
  "Some people make ordinary days a little more beautiful, and I'm glad our paths crossed.",
  'This little flower is a reminder that even the smallest gestures can bring a smile.',
  'No special occasion needed. Just a little something to celebrate a beautiful friendship.',
  'Keep smiling and keep blooming! 🌸',
];

export default function ExperienceOverlay({
  phase,
  sceneReady,
  settings,
  sparkleCount,
  onStartBloom,
  onOpenSurprise,
  onReplay,
  onUpdateSettings,
}: ExperienceOverlayProps) {
  const [dockCollapsed, setDockCollapsed] = useState(false);

  return (
    <div className="fixed inset-0 z-30 pointer-events-none flex flex-col justify-between">
      {/* ─── ELEGANT LOADING VEIL ───────────────────────────────────────── */}
      <AnimatePresence>
        {!sceneReady && (
          <motion.div
            key="loader"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.7, ease: 'easeOut' }}
            className="fixed inset-0 z-50 flex flex-col items-center justify-center pointer-events-auto"
            style={{
              background:
                'radial-gradient(circle at 50% 42%, #FFF9F5 0%, #FFE4EC 55%, #F8C8DC 100%)',
            }}
          >
            <motion.div
              animate={{ scale: [0.94, 1.06, 0.94], rotate: [0, 8, 0] }}
              transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
              className="w-14 h-14 rounded-full flex items-center justify-center mb-5"
              style={{
                background:
                  'radial-gradient(circle, rgba(255,249,245,0.95), rgba(248,200,220,0.65))',
                boxShadow: '0 0 36px rgba(244, 166, 193, 0.55)',
              }}
            >
              <span className="text-2xl" aria-hidden="true">
                🌸
              </span>
            </motion.div>
            <p className="font-display italic text-xl text-[#5D3A52] tracking-wide">
              Preparing your little garden...
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ─── PHASE 0: CINEMATIC INTRODUCTION ────────────────────────────── */}
      <AnimatePresence>
        {sceneReady && phase === 'intro' && (
          <motion.section
            key="intro"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
            className="fixed inset-0 flex flex-col items-center justify-between py-10 px-6 sm:py-14 pointer-events-none"
          >
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25, duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
              className="text-center max-w-2xl mt-2 sm:mt-4"
            >
              <h1
                className="font-display text-3xl sm:text-5xl lg:text-[3.35rem] font-semibold leading-[1.15] text-[#3D1F33] tracking-tight"
                style={{ textWrap: 'balance' }}
              >
                Hey, I made something special for you...
              </h1>
              <p className="mt-3 sm:mt-4 text-base sm:text-lg text-[#6E4A62] font-normal tracking-wide">
                Because even the smallest things can make someone smile.
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.6, duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
              className="pointer-events-auto mb-6 sm:mb-8 flex flex-col items-center gap-3"
            >
              <button
                type="button"
                onClick={onStartBloom}
                className="btn-glow-rose px-8 py-4 rounded-full text-white font-medium text-base sm:text-lg tracking-wide cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C86490] whitespace-nowrap"
              >
                Let&apos;s Bloom Something 🌸
              </button>
            </motion.div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* ─── PHASE 1: QUIET POETIC GROWTH CAPTION ───────────────────────── */}
      <AnimatePresence>
        {(phase === 'growing' || phase === 'bloomed') && (
          <motion.div
            key="growing-caption"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.7 }}
            className="fixed bottom-20 left-1/2 -translate-x-1/2 text-center px-5 pointer-events-none"
          >
            <p className="font-display italic text-xl sm:text-2xl text-[#4E2A42] drop-shadow-sm whitespace-nowrap">
              {phase === 'bloomed'
                ? 'In full bloom for you...'
                : 'Watch closely as something lovely unfolds...'}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ─── PHASE 2/3: HEARTFELT FRIENDSHIP MESSAGE CARD ───────────────── */}
      <AnimatePresence>
        {phase === 'message' && !settings.admireMode && (
          <motion.aside
            key="message-card"
            initial={{ opacity: 0, y: 26, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.97 }}
            transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
            className="fixed z-30 pointer-events-auto left-4 right-4 bottom-16 md:left-auto md:right-8 lg:right-14 md:bottom-auto md:top-1/2 md:-translate-y-1/2 md:w-[390px] lg:w-[460px]"
          >
            <div className="glass-pastel rounded-[28px] p-6 sm:p-8 lg:p-9 max-h-[54vh] sm:max-h-[82vh] overflow-y-auto scroll-soft">
              <motion.h2
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15, duration: 0.7 }}
                className="font-display text-2xl sm:text-3xl lg:text-[2.1rem] font-semibold text-[#3D1F33] leading-tight"
                style={{ textWrap: 'balance' }}
              >
                A Little Something For You 💗
              </motion.h2>

              <div className="mt-5 space-y-3.5 text-[15px] sm:text-base leading-[1.68] text-[#4E2D43]">
                {FRIENDSHIP_LINES.map((line, index) => (
                  <motion.p
                    key={index}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      delay: 0.45 + index * 0.45,
                      duration: 0.75,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className={
                      index === FRIENDSHIP_LINES.length - 1
                        ? 'font-display italic text-xl sm:text-[1.35rem] text-[#3D1F33] pt-1'
                        : ''
                    }
                  >
                    {line}
                  </motion.p>
                ))}
              </div>

              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 2.35, duration: 0.75 }}
                className="mt-7 flex flex-col items-start gap-2.5"
              >
                <button
                  type="button"
                  onClick={onOpenSurprise}
                  className="btn-glow-rose w-full sm:w-auto px-7 py-3.5 rounded-full text-white font-medium text-[15px] sm:text-base tracking-wide cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C86490] whitespace-nowrap"
                >
                  Open Your Little Surprise 💝
                </button>
                <p className="text-xs text-[#7D5570] pl-1">
                  Tip: Tap the 3D flower for sparkles, or drag to rotate
                  {sparkleCount > 0 ? ` · ${sparkleCount} sparkles released` : ''}
                </p>
              </motion.div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* ─── PHASE 4: FINAL BOUQUET SURPRISE CARD ───────────────────────── */}
      <AnimatePresence>
        {phase === 'surprise' && !settings.admireMode && (
          <motion.aside
            key="surprise-card"
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.96 }}
            transition={{ delay: 0.45, duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
            className="fixed z-30 pointer-events-auto left-4 right-4 bottom-16 md:left-auto md:right-8 lg:right-14 md:bottom-auto md:top-1/2 md:-translate-y-1/2 md:w-[390px] lg:w-[430px]"
          >
            <div className="glass-pastel rounded-[28px] p-6 sm:p-8 lg:p-9 text-center sm:text-left">
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.7, duration: 0.6 }}
                className="inline-flex items-center gap-2 text-xs font-medium tracking-wide text-[#8A5476] mb-3"
              >
                <Sparkles className="w-4 h-4 text-[#DF7BA6]" aria-hidden="true" />
                <span>For a Wonderful Friendship</span>
              </motion.div>

              <motion.h2
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.85, duration: 0.8 }}
                className="font-display text-2xl sm:text-3xl lg:text-[2.1rem] font-semibold text-[#3D1F33] leading-[1.25]"
                style={{ textWrap: 'balance' }}
              >
                Here&apos;s to more smiles, more memories, and a beautiful
                friendship! 🌷
              </motion.h2>

              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 1.3, duration: 0.7 }}
                className="mt-4 text-sm sm:text-[15px] text-[#6E4A62] leading-relaxed"
              >
                Tap anywhere on the bouquet to scatter magical sparkles, or drag
                gently to admire every bloom in 3D.
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 1.55, duration: 0.6 }}
                className="mt-6 flex flex-wrap items-center justify-center sm:justify-start gap-3"
              >
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ admireMode: true })}
                  className="btn-glow-rose px-6 py-2.5 rounded-full text-white text-sm font-medium cursor-pointer whitespace-nowrap"
                >
                  Admire Bouquet Fullscreen
                </button>
                <button
                  type="button"
                  onClick={onReplay}
                  className="px-5 py-2.5 rounded-full text-sm font-medium text-[#5D3A52] bg-white/75 hover:bg-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  Bloom Again 🌸
                </button>
              </motion.div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* ─── UNIFIED COLLAPSIBLE BOTTOM CONTROL DOCK ────────────────────── */}
      <AnimatePresence>
        {sceneReady && phase !== 'intro' && settings.hudVisible && (
          <motion.div
            key="bottom-dock"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.5 }}
            className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 pointer-events-auto flex flex-col items-center"
          >
            <button
              type="button"
              onClick={() => setDockCollapsed((v) => !v)}
              className="mb-1.5 px-3 py-1 rounded-full glass-dock text-[11px] font-medium text-[#6E4A62] hover:text-[#3D1F33] flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
              aria-label={dockCollapsed ? 'Show controls' : 'Hide controls'}
            >
              {dockCollapsed ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" />
                  <span>Controls</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" />
                  <span>Hide</span>
                </>
              )}
            </button>

            {!dockCollapsed && (
              <div className="glass-dock rounded-full px-3 py-1.5 flex items-center gap-1.5 sm:gap-2">
                {(phase === 'message' || phase === 'surprise') && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({ admireMode: !settings.admireMode })
                    }
                    className={`px-3 py-1.5 rounded-full text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      settings.admireMode
                        ? 'bg-[#F4A6C1] text-white'
                        : 'text-[#5D3A52] hover:bg-white/60'
                    }`}
                  >
                    {settings.admireMode ? (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        <span>Show Note</span>
                      </>
                    ) : (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>Admire 3D</span>
                      </>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      breezeStrength: settings.breezeStrength > 1.1 ? 0.7 : 1.45,
                    })
                  }
                  className={`px-3 py-1.5 rounded-full text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    settings.breezeStrength > 1.1
                      ? 'bg-[#DCC6F5]/80 text-[#3D1F33]'
                      : 'text-[#5D3A52] hover:bg-white/60'
                  }`}
                >
                  <Wind className="w-3.5 h-3.5" />
                  <span>
                    {settings.breezeStrength > 1.1 ? 'Breezy' : 'Gentle'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ soundEnabled: !settings.soundEnabled })
                  }
                  className={`px-3 py-1.5 rounded-full text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    settings.soundEnabled
                      ? 'bg-[#F8C8DC]/85 text-[#3D1F33]'
                      : 'text-[#5D3A52] hover:bg-white/60'
                  }`}
                  aria-label={
                    settings.soundEnabled ? 'Mute chimes' : 'Enable chimes'
                  }
                >
                  {settings.soundEnabled ? (
                    <Volume2 className="w-3.5 h-3.5" />
                  ) : (
                    <VolumeX className="w-3.5 h-3.5" />
                  )}
                  <span className="hidden sm:inline">
                    {settings.soundEnabled ? 'Chimes On' : 'Chimes Off'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onReplay}
                  className="px-3 py-1.5 rounded-full text-xs font-medium text-[#5D3A52] hover:bg-white/60 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Replay</span>
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
