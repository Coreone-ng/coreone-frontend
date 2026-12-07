"use client";

import {
  Children,
  cloneElement,
  isValidElement,
  useLayoutEffect,
  useRef,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
} from "react";
import styles from "./ScrollMotion.module.css";

/** Progressive enhancement: server-rendered content is visible without JS. */
export function HomeScrollMotion({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = root.current;
    if (!element) return;
    const targets = [...element.querySelectorAll<HTMLElement>("[data-motion]")];
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const observers: IntersectionObserver[] = [];
    const reveal = (target: HTMLElement, instant = false) => {
      if (instant) target.dataset.motionState = "ready";
      else if (
        target.dataset.motionState !== "shown" &&
        target.dataset.motionState !== "ready"
      )
        target.dataset.motionState = "shown";
      observers.forEach((observer) => observer.unobserve(target));
    };
    const revealAll = () => {
      if (preference.matches) {
        targets.forEach((target) => reveal(target, true));
        observers.forEach((observer) => observer.disconnect());
      }
    };
    if (
      !preference.matches &&
      typeof window.IntersectionObserver === "function"
    ) {
      for (const words of [false, true]) {
        const observer = new window.IntersectionObserver(
          (entries) => {
            for (const entry of entries)
              if (entry.isIntersecting) reveal(entry.target as HTMLElement);
          },
          {
            threshold: words ? 0.18 : 0.22,
            rootMargin: words ? "0px 0px -6% 0px" : "0px 0px -8% 0px",
          },
        );
        observers.push(observer);
        for (const target of targets.filter(
          (target) => (target.dataset.motion === "words") === words,
        )) {
          const bounds = target.getBoundingClientRect();
          if (
            bounds.top < window.innerHeight * (words ? 0.94 : 0.92) &&
            bounds.bottom > 0
          ) {
            reveal(target);
          } else if (target.dataset.motionState !== "shown") {
            target.dataset.motionState = "waiting";
            observer.observe(target);
          }
        }
      }
    } else targets.forEach((target) => reveal(target, true));
    // Keyboard or hash navigation must never land on visually hidden content.
    const onFocus = (event: FocusEvent) => {
      let target =
        event.target instanceof Element
          ? event.target.closest<HTMLElement>("[data-motion]")
          : null;
      while (target && element.contains(target)) {
        reveal(target, true);
        target =
          target.parentElement?.closest<HTMLElement>("[data-motion]") || null;
      }
    };
    const onHash = () => {
      let anchor: HTMLElement | null = null;
      try {
        anchor = document.getElementById(
          decodeURIComponent(window.location.hash.slice(1)),
        );
      } catch {
        return;
      }
      if (!anchor || !element.contains(anchor)) return;
      targets
        .filter((target) => anchor === target || target.contains(anchor))
        .forEach((target) => reveal(target, true));
    };
    element.addEventListener("focusin", onFocus);
    window.addEventListener("hashchange", onHash);
    preference.addEventListener("change", revealAll);
    onHash();
    return () => {
      observers.forEach((observer) => observer.disconnect());
      element.removeEventListener("focusin", onFocus);
      window.removeEventListener("hashchange", onHash);
      preference.removeEventListener("change", revealAll);
      // Strict Mode, hot reloads and unmounts cannot leave invisible content.
      targets.forEach((target) => {
        delete target.dataset.motionState;
      });
    };
  }, []);
  return (
    <div ref={root} className={styles.root}>
      {children}
    </div>
  );
}

/** Keep real text, whitespace, explicit line breaks and heading semantics. */
export function MotionText({
  children,
  delay = 80,
  step = 42,
}: {
  children: ReactNode;
  delay?: number;
  step?: number;
}) {
  let index = 0;
  function words(nodes: ReactNode): ReactNode {
    return Children.map(nodes, (node) => {
      if (typeof node === "string" || typeof node === "number")
        return String(node)
          .split(/(\s+)/)
          .map((part, key) => {
            if (!part || /^\s+$/.test(part)) return part;
            const word = index++;
            return (
              <span key={key} className={styles.wordMask}>
                <span
                  className={styles.word}
                  style={
                    { "--word-delay": `${word * step}ms` } as CSSProperties
                  }
                >
                  {part}
                </span>
              </span>
            );
          });
      if (
        isValidElement<{ children?: ReactNode }>(node) &&
        node.props.children !== undefined
      )
        return cloneElement(
          node as ReactElement<{ children?: ReactNode }>,
          {},
          words(node.props.children),
        );
      return node;
    });
  }
  return (
    <span
      className={styles.words}
      data-motion="words"
      style={{ "--motion-delay": `${delay}ms` } as CSSProperties}
    >
      {words(children)}
    </span>
  );
}
