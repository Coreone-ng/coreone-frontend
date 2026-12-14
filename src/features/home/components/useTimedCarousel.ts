"use client";

import { useEffect, useRef, useState, type HTMLAttributes } from "react";

export const CAROUSEL_ROTATION_MS = 10_000;
export const CAROUSEL_TRANSITION_MS = 600;

/** One clock for feature and testimonial rotation; CSS only draws its progress. */
export function useTimedCarousel(length: number) {
  const [selection, setSelection] = useState({
    index: 0,
    previous: -1,
    cycle: 0,
  });
  const [inView, setInView] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(true);
  const [paused, setPaused] = useState(false);
  const [keyboardFocused, setKeyboardFocused] = useState(false);
  const countdown = useRef({ cycle: -1, remaining: CAROUSEL_ROTATION_MS });
  const keyboardInteraction = useRef(false);
  const root = useRef<HTMLDivElement>(null);
  const interactionPaused = paused || keyboardFocused;
  const running = inView && pageVisible && !reducedMotion && !interactionPaused;

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const motion = () => setReducedMotion(preference.matches);
    const visibility = () =>
      setPageVisible(document.visibilityState === "visible");
    motion();
    visibility();
    preference.addEventListener("change", motion);
    document.addEventListener("visibilitychange", visibility);
    const observer =
      typeof IntersectionObserver === "function"
        ? new IntersectionObserver(
            ([entry]) => setInView(entry.isIntersecting),
            { threshold: 0.1 },
          )
        : null;
    if (observer && root.current) observer.observe(root.current);
    else setInView(true);
    return () => {
      observer?.disconnect();
      preference.removeEventListener("change", motion);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);

  useEffect(() => {
    if (countdown.current.cycle !== selection.cycle)
      countdown.current = {
        cycle: selection.cycle,
        remaining: CAROUSEL_ROTATION_MS,
      };
    if (!running || length < 2) return;
    let cancelled = false;
    const started = performance.now();
    const timer = window.setTimeout(() => {
      // A callback already queued at a pause/selection boundary must not
      // consume the next cycle's remaining time or advance its slide.
      if (cancelled) return;
      countdown.current.remaining = 0;
      setSelection((current) =>
        current.cycle === selection.cycle
          ? {
              index: (current.index + 1) % length,
              previous: current.index,
              cycle: current.cycle + 1,
            }
          : current,
      );
    }, countdown.current.remaining);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      countdown.current.remaining = Math.max(
        0,
        countdown.current.remaining - (performance.now() - started),
      );
    };
  }, [running, selection.cycle, length]);

  useEffect(() => {
    if (selection.previous < 0) return;
    const timer = window.setTimeout(
      () =>
        setSelection((current) =>
          current.cycle === selection.cycle
            ? { ...current, previous: -1 }
            : current,
        ),
      reducedMotion ? 0 : CAROUSEL_TRANSITION_MS,
    );
    return () => window.clearTimeout(timer);
  }, [selection.cycle, selection.previous, reducedMotion]);

  function select(index: number, pointer = false) {
    if (pointer) {
      keyboardInteraction.current = false;
      setKeyboardFocused(false);
    }
    setSelection((current) => ({
      index,
      previous: current.index === index ? current.previous : current.index,
      cycle: current.cycle + 1,
    }));
  }
  function togglePaused() {
    setPaused(!interactionPaused);
    keyboardInteraction.current = false;
    setKeyboardFocused(false);
  }
  const isControl = (target: EventTarget) =>
    target instanceof Element && !!target.closest("[data-rotation-control]");
  const interactionProps: Pick<
    HTMLAttributes<HTMLDivElement>,
    | "onPointerDownCapture"
    | "onKeyDownCapture"
    | "onFocusCapture"
    | "onBlurCapture"
  > = {
    onPointerDownCapture: (event) => {
      keyboardInteraction.current = false;
      if (!isControl(event.target)) setKeyboardFocused(false);
    },
    onKeyDownCapture: (event) => {
      if (!isControl(event.target)) {
        keyboardInteraction.current = true;
        setKeyboardFocused(true);
      }
    },
    onFocusCapture: (event) => {
      if (!isControl(event.target))
        setKeyboardFocused(
          keyboardInteraction.current || event.target.matches(":focus-visible"),
        );
    },
    onBlurCapture: (event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) {
        keyboardInteraction.current = false;
        setKeyboardFocused(false);
      }
    },
  };
  return {
    selection,
    root,
    inView,
    reducedMotion,
    interactionPaused,
    running,
    select,
    togglePaused,
    interactionProps,
  };
}
