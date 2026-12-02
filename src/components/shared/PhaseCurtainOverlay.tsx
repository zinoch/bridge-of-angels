import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';

interface PhaseCurtainOverlayProps {
  visible: boolean;
  phaseNumber: number;
  title: string;
  subtitle: string;
}

const ease = [0.76, 0, 0.24, 1] as const;

/**
 * Full-stage curtain wipe between phases: a terracotta sweep followed by a frosted ivory title card.
 */
export const PhaseCurtainOverlay: React.FC<PhaseCurtainOverlayProps> = ({
  visible,
  phaseNumber,
  title,
  subtitle,
}) => {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key={`curtain-${phaseNumber}`}
          className="pointer-events-none absolute inset-0 z-50 overflow-hidden"
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.35 } }}
        >
          {/* terracotta sweep */}
          <motion.div
            className="absolute inset-0 bg-[#d96b43]"
            initial={{ x: '-100%' }}
            animate={{ x: '100%' }}
            transition={{ duration: 0.7, ease }}
          />
          {/* frosted ivory veil */}
          <motion.div
            className="absolute inset-0 bg-[#faf8f5]/85 backdrop-blur-xl"
            initial={{ clipPath: 'inset(0 100% 0 0)' }}
            animate={{ clipPath: 'inset(0 0% 0 0)' }}
            transition={{ duration: 0.55, ease, delay: 0.08 }}
          />
          <div className="absolute inset-0 flex items-center justify-center p-6">
            <motion.div
              initial={{ scale: 0.92, opacity: 0, y: 18, rotate: -1.5 }}
              animate={{ scale: 1, opacity: 1, y: 0, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 260, damping: 20, delay: 0.22 }}
              className="ceramic-card rounded-[28px] px-10 py-8 max-w-lg w-full text-center space-y-2.5 shadow-[0_30px_70px_-20px_rgba(28,25,23,0.3)]"
            >
              <p className="text-[11px] font-semibold tracking-[0.2em] text-[#d96b43]">
                STAGE <span className="font-mono-tabular">{String(phaseNumber).padStart(2, '0')}</span> / 11
              </p>
              <h2 className="font-editorial text-[28px] sm:text-[34px] leading-tight text-[#1c1917]">{title}</h2>
              <p className="text-[13px] text-[#6e675f] leading-relaxed">{subtitle}</p>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
