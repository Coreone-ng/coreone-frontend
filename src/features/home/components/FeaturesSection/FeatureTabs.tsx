"use client";

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import { features } from "../../data/features";
import { DeviceMockups } from "../DeviceMockups/DeviceMockups";
import { Action } from "@/components/ui/Action/Action";
import { site } from "@/config/site";
import styles from "./FeaturesSection.module.css";

const ROTATION_MS = 10_000;
const TRANSITION_MS = 600;

export function FeatureTabs() {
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
  const countdown = useRef({ cycle: -1, remaining: ROTATION_MS });
  const keyboardInteraction = useRef(false);
  const showcase = useRef<HTMLDivElement>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const selected = selection.index;
  const interactionPaused = paused || keyboardFocused;
  const running =
    inView && pageVisible && !reducedMotion && !paused && !keyboardFocused;

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const motion = () => setReducedMotion(preference.matches);
    const visibility = () =>
      setPageVisible(document.visibilityState === "visible");
    motion();
    visibility();
    preference.addEventListener("change", motion);
    document.addEventListener("visibilitychange", visibility);
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      {
        threshold: 0.1,
      },
    );
    if (showcase.current) observer.observe(showcase.current);
    return () => {
      observer.disconnect();
      preference.removeEventListener("change", motion);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);

  // The clock owns rotation; CSS only draws its progress. A CSS animation-end
  // event can be lost when visibility or pause changes at the deadline.
  useEffect(() => {
    if (countdown.current.cycle !== selection.cycle) {
      countdown.current = { cycle: selection.cycle, remaining: ROTATION_MS };
    }
    if (!running) return;
    const started = performance.now();
    const timer = window.setTimeout(() => {
      countdown.current.remaining = 0;
      setSelection((current) =>
        current.cycle === selection.cycle
          ? {
              index: (current.index + 1) % features.length,
              previous: current.index,
              cycle: current.cycle + 1,
            }
          : current,
      );
    }, countdown.current.remaining);
    return () => {
      window.clearTimeout(timer);
      countdown.current.remaining = Math.max(
        0,
        countdown.current.remaining - (performance.now() - started),
      );
    };
  }, [running, selection.cycle]);

  useEffect(() => {
    if (selection.previous < 0) return;
    const timer = window.setTimeout(
      () => {
        setSelection((current) =>
          current.cycle === selection.cycle
            ? { ...current, previous: -1 }
            : current,
        );
      },
      reducedMotion ? 0 : TRANSITION_MS,
    );
    return () => window.clearTimeout(timer);
  }, [selection.cycle, selection.previous, reducedMotion]);

  function select(index: number) {
    setSelection((current) => ({
      index,
      previous: current.index === index ? current.previous : current.index,
      cycle: current.cycle + 1,
    }));
  }
  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next = index;
    if (event.key === "ArrowDown" || event.key === "ArrowRight")
      next = (index + 1) % features.length;
    else if (event.key === "ArrowUp" || event.key === "ArrowLeft")
      next = (index - 1 + features.length) % features.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = features.length - 1;
    else return;
    event.preventDefault();
    select(next);
    buttons.current[next]?.focus();
  }

  return (
    <div
      data-motion="rise"
      ref={showcase}
      className={styles.showcase}
      data-visible={inView}
      data-running={running}
      style={{ "--feature-duration": `${ROTATION_MS}ms` } as CSSProperties}
      onPointerDownCapture={(event) => {
        keyboardInteraction.current = false;
        if (!(
          event.target instanceof HTMLElement &&
          event.target.dataset.rotationControl
        ))
          setKeyboardFocused(false);
      }}
      onKeyDownCapture={(event) => {
        if (!(
          event.target instanceof HTMLElement &&
          event.target.dataset.rotationControl
        )) {
          keyboardInteraction.current = true;
          setKeyboardFocused(true);
        }
      }}
      onFocusCapture={(event) => {
        if (!(
          event.target instanceof HTMLElement &&
          event.target.dataset.rotationControl
        )) {
          setKeyboardFocused(
            keyboardInteraction.current ||
              (event.target instanceof HTMLElement &&
                event.target.matches(":focus-visible")),
          );
        }
      }}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          keyboardInteraction.current = false;
          setKeyboardFocused(false);
        }
      }}
    >
      <div className={styles.pattern} aria-hidden="true">
        <img
          src="/assets/home/1114-214981/da5e6.svg"
          width={1920}
          height={1440}
          alt=""
          loading="lazy"
        />
        <img
          src="/assets/home/1114-214981/f450c.svg"
          width={1920}
          height={1440}
          alt=""
          loading="lazy"
        />
      </div>
      <div className={styles.selection}>
        <div
          role="tablist"
          aria-label="Product features"
          aria-orientation="vertical"
          className={styles.tabs}
        >
          {features.map((item, index) => (
            <div
              key={item.id}
              className={`${styles.tabRow} ${selected === index ? styles.activeRow : ""}`}
              style={{ gridRow: index * 2 + 1 }}
            >
              <button
                ref={(node) => {
                  buttons.current[index] = node;
                }}
                type="button"
                role="tab"
                id={`tab-${item.id}`}
                aria-selected={selected === index}
                aria-describedby={
                  selected === index ? `description-${item.id}` : undefined
                }
                aria-controls={`panel-${item.id}`}
                tabIndex={selected === index ? 0 : -1}
                className={styles.tab}
                onKeyDown={(event) => navigate(event, index)}
                onClick={(event) => {
                  if (event.detail > 0) setKeyboardFocused(false);
                  select(index);
                }}
              >
                <img
                  src={
                    selected === index
                      ? (item.activeIcon ?? item.icon)
                      : item.icon
                  }
                  width={24}
                  height={24}
                  alt=""
                  loading="lazy"
                />
                {item.label}
              </button>
            </div>
          ))}
        </div>
        {/* Stable grid rows let each description expand without reordering the tabs. */}
        {features.map((item, index) => (
          <div
            key={item.id}
            className={`${styles.description} ${selected === index ? styles.descriptionActive : ""}`}
            style={{ gridRow: index * 2 + 2 }}
            aria-hidden={selected !== index}
            inert={selected !== index}
          >
            <div className={styles.descriptionClip}>
              <div className={styles.descriptionContent}>
                <p id={`description-${item.id}`}>
                  {item.description ?? "Preview unavailable."}
                </p>
                <Action href={site.destinations.signup}>Try CoreOne Now</Action>
                <div className={styles.progress} aria-hidden="true">
                  <span key={selection.cycle} />
                </div>
              </div>
            </div>
          </div>
        ))}
        {!reducedMotion && (
          <button
            type="button"
            className={styles.rotationControl}
            data-rotation-control="true"
            aria-label={
              interactionPaused
                ? "Resume feature animations"
                : "Pause feature animations"
            }
            onClick={() => {
              setPaused(!interactionPaused);
              keyboardInteraction.current = false;
              setKeyboardFocused(false);
            }}
          >
            {interactionPaused ? "▶ Resume" : "Ⅱ Pause"}
          </button>
        )}
      </div>
      <div className={styles.preview}>
        {features.map((item, index) => {
          const active = selected === index;
          const leaving = selection.previous === index && !reducedMotion;
          return (
            <div
              key={item.id}
              className={`${styles.previewPanel} ${active ? styles.previewActive : styles.previewLeaving}`}
              role="tabpanel"
              id={`panel-${item.id}`}
              aria-labelledby={`tab-${item.id}`}
              aria-hidden={!active}
              hidden={!active && !leaving}
              inert={!active}
              tabIndex={active ? 0 : -1}
            >
              {(active || leaving) && (
                <div className={styles.previewMotion}>
                  {item.desktop && item.mobile ? (
                    <div className={styles.devices}>
                      <DeviceMockups
                        desktop={item.desktop}
                        mobile={item.mobile}
                        desktopCrop={item.desktopCrop}
                        mobileCrop={item.mobileCrop}
                        desktopPosition={item.desktopPosition}
                        mobilePosition={item.mobilePosition}
                        desktopInset={item.desktopInset}
                        label={`CoreOne ${item.label}`}
                      />
                    </div>
                  ) : (
                    <div className={styles.unavailable}>
                      <h3>{item.label}</h3>
                      <p>Preview unavailable.</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
