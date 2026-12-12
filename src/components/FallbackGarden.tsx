import { motion } from 'motion/react';
import { ExperiencePhase } from '../types/garden';

interface FallbackGardenProps {
  phase: ExperiencePhase;
  onFlowerTap: () => void;
}

export default function FallbackGarden({
  phase,
  onFlowerTap,
}: FallbackGardenProps) {
  const isBloomed =
    phase === 'growing' ||
    phase === 'bloomed' ||
    phase === 'message' ||
    phase === 'surprise';

  return (
    <div
      className="fixed inset-0 z-0 flex items-center justify-center overflow-hidden"
      style={{
        background:
          'radial-gradient(circle at 50% 35%, #FFF9F5 0%, #FFE4EC 48%, #F8C8DC 82%, #DCC6F5 100%)',
      }}
      onClick={onFlowerTap}
    >
      <motion.div
        animate={{
          scale: phase === 'surprise' ? 1.12 : isBloomed ? 1 : 0.78,
          y: isBloomed ? -18 : 12,
        }}
        transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }}
        className="relative flex items-center justify-center"
      >
        <svg
          width="320"
          height="360"
          viewBox="0 0 320 360"
          fill="none"
          aria-label="Pastel Botanical Illustration"
        >
          <defs>
            <radialGradient id="fbGlow" cx="50%" cy="45%" r="50%">
              <stop offset="0%" stopColor="#FFF9F5" stopOpacity="0.95" />
              <stop offset="55%" stopColor="#F8C8DC" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#DCC6F5" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="fbPetal" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F48BB6" />
              <stop offset="55%" stopColor="#F9B4D0" />
              <stop offset="100%" stopColor="#FFE4EC" />
            </linearGradient>
          </defs>
          <circle cx="160" cy="145" r="135" fill="url(#fbGlow)" />
          {isBloomed ? (
            <g>
              <path
                d="M160 330 C154 270, 168 215, 160 155"
                stroke="#76AB88"
                strokeWidth="7"
                strokeLinecap="round"
              />
              <ellipse
                cx="132"
                cy="245"
                rx="28"
                ry="12"
                transform="rotate(-28 132 245)"
                fill="#8AC19B"
              />
              <ellipse
                cx="188"
                cy="218"
                rx="26"
                ry="11"
                transform="rotate(26 188 218)"
                fill="#8AC19B"
              />
              {Array.from({ length: 10 }, (_, idx) => (
                <ellipse
                  key={idx}
                  cx="160"
                  cy="102"
                  rx="24"
                  ry="48"
                  fill="url(#fbPetal)"
                  fillOpacity="0.9"
                  transform={`rotate(${idx * 36} 160 140)`}
                />
              ))}
              <circle cx="160" cy="140" r="18" fill="#FFE099" />
            </g>
          ) : (
            <g className="animate-float-slow">
              <ellipse cx="160" cy="180" rx="22" ry="30" fill="#F8C8DC" />
              <ellipse
                cx="160"
                cy="180"
                rx="34"
                ry="12"
                stroke="#FFF9F5"
                strokeWidth="2"
                transform="rotate(-22 160 180)"
              />
            </g>
          )}
        </svg>
      </motion.div>
    </div>
  );
}
