import { useEffect, useState } from 'react';

export type MotionModule = typeof import('framer-motion');

let loadPromise: Promise<MotionModule> | undefined;

export function loadMotionModule(): Promise<MotionModule> {
  loadPromise ??= import('framer-motion');
  return loadPromise;
}

/** Loads framer-motion after mount — keeps it out of the initial route chunk. */
export function useMotionModule(): MotionModule | null {
  const [mod, setMod] = useState<MotionModule | null>(null);
  useEffect(() => {
    let active = true;
    loadMotionModule().then((m) => {
      if (active) setMod(m);
    });
    return () => {
      active = false;
    };
  }, []);
  return mod;
}