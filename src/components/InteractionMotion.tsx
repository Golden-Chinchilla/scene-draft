"use client";

import type { ReactNode } from "react";
import { domAnimation, LazyMotion, MotionConfig, useReducedMotion, type HTMLMotionProps } from "motion/react";
import * as m from "motion/react-m";

const settle = { duration: 0.16, ease: "easeOut" } as const;

export function InteractionMotion({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion="user" transition={settle}>{children}</MotionConfig>
    </LazyMotion>
  );
}

export function PressButton(props: HTMLMotionProps<"button">) {
  const reduceMotion = useReducedMotion();

  return (
    <m.button
      {...props}
      whileTap={reduceMotion || props.disabled ? undefined : { scale: 0.97 }}
    />
  );
}

export function useEnterMotion(animateOnMount = true, distance = 5) {
  const reduceMotion = useReducedMotion();
  return {
    initial: animateOnMount && !reduceMotion ? { opacity: 0, y: distance } : false as const,
    animate: { opacity: 1, y: 0 },
  };
}

export function EnterMotion({
  animateOnMount,
  distance,
  ...props
}: HTMLMotionProps<"div"> & { animateOnMount?: boolean; distance?: number }) {
  const animation = useEnterMotion(animateOnMount, distance);
  return <m.div {...props} {...animation} />;
}
