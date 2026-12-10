import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';
import { motionDuration, motionEaseOut } from '@/components/animations/variants';
import { usePrefersReducedMotion } from '@/components/animations/usePrefersReducedMotion';
import { useMotionModule } from '@/lib/motion/useMotionModule';

export type MotionSectionProps = HTMLAttributes<HTMLDivElement> & {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
};

export function MotionSection({ children, className, style }: MotionSectionProps) {
  const reduced = usePrefersReducedMotion();
  const motionMod = useMotionModule();

  if (!motionMod) {
    return (
      <div className={className} style={style}>
        {children}
      </div>
    );
  }

  const MotionDiv = motionMod.motion.div;

  return (
    <MotionDiv
      className={className}
      style={style}
      initial={reduced ? { opacity: 1, y: 0 } : { opacity: 0, y: 32 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{
        duration: reduced ? 0.15 : motionDuration.section,
        ease: motionEaseOut,
      }}
    >
      {children}
    </MotionDiv>
  );
}