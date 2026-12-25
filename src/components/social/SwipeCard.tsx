'use client';

import { forwardRef, useImperativeHandle } from 'react';
import { animate, motion, useMotionValue, useTransform } from 'framer-motion';
import type { SwipeAction } from '@/types/social';

/** How far (px) or how fast (px/s) a drag must go to count as a swipe. */
const DISTANCE = 120;
const SPEED = 700;

export type SwipeCardHandle = {
  /** Animate the card off screen: right for like, left for pass, down for save. */
  flyOut: (action: SwipeAction) => Promise<void>;
  /** Spring the card back to the middle (used when an action fails or is not allowed). */
  reset: () => void;
};

type Props = {
  children: React.ReactNode;
  disabled?: boolean;
  /** Called when the user drags far or fast enough: 'like' (right) or 'pass' (left). */
  onSwipe: (action: 'like' | 'pass') => void;
};

/**
 * Tinder-style card: drag right to like, left to pass. The card tilts with the drag and
 * shows a LIKE / NOPE stamp; a short drag springs back. Vertical scrolling still works on phones.
 */
const SwipeCard = forwardRef<SwipeCardHandle, Props>(function SwipeCard({ children, disabled, onSwipe }, ref) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const opacity = useMotionValue(1);
  const rotate = useTransform(x, [-400, 0, 400], [-14, 0, 14]);
  const likeOpacity = useTransform(x, [20, DISTANCE], [0, 1]);
  const nopeOpacity = useTransform(x, [-DISTANCE, -20], [1, 0]);

  const reset = () => {
    const spring = { type: 'spring', stiffness: 420, damping: 32 } as const;
    animate(x, 0, spring);
    animate(y, 0, spring);
    animate(opacity, 1, { duration: 0.15 });
  };

  useImperativeHandle(ref, () => ({
    reset,
    flyOut: async (action) => {
      const off = typeof window === 'undefined' ? 800 : window.innerWidth;
      const ease = { duration: 0.28, ease: 'easeIn' } as const;
      if (action === 'save') {
        await Promise.all([animate(y, 380, ease), animate(opacity, 0, ease)]);
      } else {
        await Promise.all([
          animate(x, action === 'like' ? off : -off, ease),
          animate(opacity, 0.6, ease),
        ]);
      }
    },
  }));

  return (
    <motion.div
      drag={disabled ? false : 'x'}
      dragElastic={0.85}
      dragMomentum={false}
      style={{ x, y, rotate, opacity }}
      onDragEnd={(_, info) => {
        const { offset, velocity } = info;
        if (offset.x > DISTANCE || velocity.x > SPEED) onSwipe('like');
        else if (offset.x < -DISTANCE || velocity.x < -SPEED) onSwipe('pass');
        else reset();
      }}
      className="relative cursor-grab touch-pan-y select-none active:cursor-grabbing [&_img]:pointer-events-none"
    >
      <motion.span
        aria-hidden
        style={{ opacity: likeOpacity }}
        className="pointer-events-none absolute left-5 top-16 z-10 -rotate-12 rounded-lg border-4 border-emerald-500 bg-white/80 px-3 py-1 text-2xl font-black tracking-widest text-emerald-600"
      >
        LIKE
      </motion.span>
      <motion.span
        aria-hidden
        style={{ opacity: nopeOpacity }}
        className="pointer-events-none absolute right-5 top-16 z-10 rotate-12 rounded-lg border-4 border-rose-500 bg-white/80 px-3 py-1 text-2xl font-black tracking-widest text-rose-600"
      >
        NOPE
      </motion.span>
      {children}
    </motion.div>
  );
});

export default SwipeCard;
