import { useMemo } from 'react';
import { motion } from 'motion/react';

interface PetalShowerOverlayProps {
  active: boolean;
}

export default function PetalShowerOverlay({ active }: PetalShowerOverlayProps) {
  const petals = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => ({
        id: i,
        left: `${(i * 3.7 + (i % 5) * 4) % 100}%`,
        size: 14 + (i % 5) * 4,
        delay: (i % 9) * 0.38,
        duration: 5.5 + (i % 4) * 1.4,
        drift: (i % 2 === 0 ? 1 : -1) * (35 + (i % 4) * 20),
        rotate: (i % 2 === 0 ? 1 : -1) * (160 + (i % 3) * 90),
        color: ['#F8C8DC', '#FFE4EC', '#F4A6C1', '#DCC6F5', '#FFF9F5'][i % 5],
      })),
    [],
  );

  if (!active) return null;

  return (
    <div
      className="fixed inset-0 pointer-events-none z-20 overflow-hidden"
      aria-hidden="true"
    >
      {petals.map((p) => (
        <motion.div
          key={p.id}
          initial={{ y: -40, x: 0, opacity: 0, rotate: 0 }}
          animate={{
            y: ['0vh', '108vh'],
            x: [0, p.drift, -p.drift * 0.5, p.drift * 0.4],
            opacity: [0, 0.9, 0.85, 0],
            rotate: [0, p.rotate],
          }}
          transition={{
            duration: p.duration,
            delay: p.delay,
            repeat: Infinity,
            ease: 'linear',
          }}
          style={{
            position: 'absolute',
            left: p.left,
            top: -30,
          }}
        >
          <svg
            width={p.size}
            height={p.size * 1.25}
            viewBox="0 0 24 30"
            fill="none"
          >
            <path
              d="M12 1C18.5 5 23 12.5 21 20.5C19.5 26 15.5 29 12 29C8.5 29 4.5 26 3 20.5C1 12.5 5.5 5 12 1Z"
              fill={p.color}
              fillOpacity="0.88"
            />
          </svg>
        </motion.div>
      ))}
    </div>
  );
}
