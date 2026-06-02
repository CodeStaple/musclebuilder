"use client";

import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type HTMLMotionProps,
  type Transition,
  type Variants,
} from "framer-motion";
import { useEffect, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export { motion, AnimatePresence };

export const springSnappy: Transition = { type: "spring", stiffness: 420, damping: 32 };
export const springSoft: Transition = { type: "spring", stiffness: 260, damping: 26 };
export const easeOutFast: Transition = { duration: 0.22, ease: [0.16, 1, 0.3, 1] };

export const fadeUpVariants: Variants = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: easeOutFast },
};

export const popVariants: Variants = {
  hidden: { opacity: 0, scale: 0.92 },
  visible: { opacity: 1, scale: 1, transition: springSnappy },
};

export const staggerContainerVariants: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.06, delayChildren: 0.02 } },
};

type DivProps = HTMLMotionProps<"div"> & { children?: ReactNode };

export function FadeIn({ children, className, ...rest }: DivProps) {
  return (
    <motion.div className={className} variants={fadeUpVariants} initial="hidden" animate="visible" {...rest}>
      {children}
    </motion.div>
  );
}

export function Reveal({ children, className, ...rest }: DivProps) {
  return (
    <motion.div
      className={className}
      variants={fadeUpVariants}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: "-60px" }}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

export function Stagger({ children, className, ...rest }: DivProps) {
  return (
    <motion.div
      className={className}
      variants={staggerContainerVariants}
      initial="hidden"
      animate="visible"
      {...rest}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({ children, className, ...rest }: DivProps) {
  return (
    <motion.div className={className} variants={fadeUpVariants} {...rest}>
      {children}
    </motion.div>
  );
}

const PRESS_PROPS = {
  whileHover: { y: -2, scale: 1.01 },
  whileTap: { scale: 0.97 },
  transition: springSnappy,
} as const;

export function Pressable({ children, className, ...rest }: HTMLMotionProps<"button"> & { children?: ReactNode }) {
  return (
    <motion.button className={className} {...PRESS_PROPS} {...rest}>
      {children}
    </motion.button>
  );
}

export function pressableProps() {
  return PRESS_PROPS;
}

export function AnimatedNumber({
  value,
  className,
  format = (v) => Math.round(v).toLocaleString(),
}: {
  value: number;
  className?: string;
  format?: (value: number) => string;
}) {
  const reduceMotion = useReducedMotion();
  const motionValue = useMotionValue(value);
  const spring = useSpring(motionValue, { stiffness: 140, damping: 24, mass: 0.6 });
  const display = useTransform(spring, (current) => format(current));

  useEffect(() => {
    motionValue.set(value);
  }, [value, motionValue]);

  if (reduceMotion) return <span className={className}>{format(value)}</span>;
  return <motion.span className={className}>{display}</motion.span>;
}

export function AnimatedBar({
  ratio,
  className,
  barClassName,
  delay = 0,
}: {
  ratio: number;
  className?: string;
  barClassName?: string;
  delay?: number;
}) {
  const clamped = Math.max(0, Math.min(1, ratio));
  return (
    <div className={cn("h-1.5 overflow-hidden rounded bg-surface-2", className)}>
      <motion.div
        className={cn("h-full rounded", barClassName)}
        initial={{ width: 0 }}
        animate={{ width: `${clamped * 100}%` }}
        transition={{ ...easeOutFast, delay, duration: 0.6 }}
      />
    </div>
  );
}
