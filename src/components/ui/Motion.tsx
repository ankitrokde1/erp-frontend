import React, { useEffect, useState } from 'react';
import { animate, motion, useReducedMotion } from 'framer-motion';

export function PageTransition({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const prefersReduced = useReducedMotion();
  return (
    <motion.div
      initial={prefersReduced ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerGrid({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const prefersReduced = useReducedMotion();
  return (
    <motion.div
      initial={prefersReduced ? false : 'hidden'}
      animate="visible"
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: 0.035,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 8 },
        visible: { opacity: 1, y: 0, transition: { duration: 0.2, ease: 'easeOut' } },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function CountUpNumber({
  value,
  decimals = 0,
  formatter,
}: {
  value: number;
  decimals?: number;
  formatter?: (val: number) => string;
}) {
  const prefersReduced = useReducedMotion();
  const [display, setDisplay] = useState<number>(value);

  useEffect(() => {
    if (prefersReduced) {
      return;
    }
    const controls = animate(0, value, {
      duration: 0.28,
      ease: 'easeOut',
      onUpdate: (latest) => setDisplay(latest),
    });
    return () => controls.stop();
  }, [value, prefersReduced]);

  const current = prefersReduced ? value : display;
  if (formatter) return <>{formatter(current)}</>;
  const rounded =
    decimals > 0 ? Number(current.toFixed(decimals)) : Math.round(current);
  return <>{rounded.toLocaleString('en-IN')}</>;
}
