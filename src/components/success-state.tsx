"use client";

import { MotionConfig, motion } from "motion/react";

export function SuccessState({
  title,
  description,
  children,
}: {
  title: string;
  description: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <MotionConfig reducedMotion="user">
      <div
        role="status"
        className="flex flex-1 flex-col items-center justify-center gap-6 pb-16 text-center"
      >
        <motion.div
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", duration: 0.5, bounce: 0.4 }}
          className="bg-primary/10 text-primary dark:text-chart-2 flex size-16 items-center justify-center rounded-full"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="size-8"
            aria-hidden
          >
            <motion.path
              d="M5 12.5l4.5 4.5L19 7.5"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ delay: 0.2, duration: 0.35, ease: "easeOut" }}
            />
          </svg>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15, duration: 0.3, ease: "easeOut" }}
          className="flex flex-col items-center gap-6"
        >
          <div className="flex max-w-sm flex-col gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
            <p className="text-muted-foreground text-base leading-7 text-balance">
              {description}
            </p>
          </div>
          {children && (
            <div className="flex flex-wrap justify-center gap-2">
              {children}
            </div>
          )}
        </motion.div>
      </div>
    </MotionConfig>
  );
}
