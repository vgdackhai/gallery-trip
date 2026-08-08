"use client";

import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";

/**
 * App-wide Motion config. `reducedMotion="user"` makes every animation respect the
 * OS "reduce motion" setting — transforms are skipped, opacity still cross-fades.
 */
export default function MotionProvider({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
