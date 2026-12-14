"use client";

import { useRef, type CSSProperties, type KeyboardEvent } from "react";
import { useTimedCarousel, CAROUSEL_ROTATION_MS } from "../useTimedCarousel";
import { features } from "../../data/features";
import { DeviceMockups } from "../DeviceMockups/DeviceMockups";
import { Action } from "@/components/ui/Action/Action";
import { site } from "@/config/site";
import styles from "./FeaturesSection.module.css";

export function FeatureTabs() {
  const {
    selection,
    root: showcase,
    inView,
    reducedMotion,
    interactionPaused,
    running,
    select,
    togglePaused,
    interactionProps,
  } = useTimedCarousel(features.length);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const selected = selection.index;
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
      style={
        { "--feature-duration": `${CAROUSEL_ROTATION_MS}ms` } as CSSProperties
      }
      {...interactionProps}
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
                aria-controls={`panel-${item.id} mobile-panel-${item.id}`}
                tabIndex={selected === index ? 0 : -1}
                className={styles.tab}
                onKeyDown={(event) => navigate(event, index)}
                onClick={(event) => {
                  select(index, event.detail > 0);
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
                <div
                  className={styles.mobilePreview}
                  role="tabpanel"
                  id={`mobile-panel-${item.id}`}
                  aria-labelledby={`tab-${item.id}`}
                  hidden={selected !== index}
                  tabIndex={selected === index ? 0 : -1}
                >
                  {selected === index && item.desktop && item.mobile && (
                    <DeviceMockups
                      desktop={item.desktop}
                      mobile={item.mobile}
                      desktopCrop={item.desktopCrop}
                      mobileCrop={item.mobileCrop}
                      mobilePosition={item.mobilePosition}
                      mobileOnly
                      label={`CoreOne ${item.label}`}
                    />
                  )}
                </div>
              </div>
            </div>
          </div>
        ))}
        {!reducedMotion && (
          <button
            hidden
            type="button"
            className={styles.rotationControl}
            data-rotation-control="true"
            aria-label={
              interactionPaused
                ? "Resume feature animations"
                : "Pause feature animations"
            }
            onClick={togglePaused}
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
