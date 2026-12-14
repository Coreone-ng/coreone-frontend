"use client";

import { useRef, type CSSProperties, type KeyboardEvent } from "react";
import {
  useTimedCarousel,
  CAROUSEL_ROTATION_MS,
  CAROUSEL_TRANSITION_MS,
} from "../useTimedCarousel";
import Image from "next/image";
import { MotionText } from "../ScrollMotion/ScrollMotion";
import styles from "./TestimonialsSection.module.css";

// Portrait slots and attribution follow the supplied variants; layer labels can
// differ from the actual author copy shown in the design.
const stories = [
  {
    image: "portrait-1.webp",
    width: 800,
    height: 800,
    crop: "111.33%",
    top: "-5.67%",
    quote:
      "I used to piece my numbers together from Excel and WhatsApp receipts. Now my invoices, expenses and bank statements sit in one place, and I can see who owes me at a glance.",
    author: "Ifeoma N., owner, fashion retail brand, Lekki",
  },
  {
    image: "portrait-2.webp",
    width: 800,
    height: 1067,
    crop: "148.44%",
    top: "-9.37%",
    quote:
      "My clients’ records used to reach me as photos and half-filled sheets. With CoreOne I get proper double-entry books and an audit trail, so I spend my time reviewing instead of chasing.",
    author: "Babatunde A., independent accountant, Ikeja",
  },
  {
    image: "portrait-3.webp",
    width: 800,
    height: 1067,
    crop: "148.44%",
    top: "-9.37%",
    quote:
      "Retyping bank statements took me hours every month. Now I upload the file, check each line, and only then post it. Nothing reaches the books until I've reviewed it",
    author: "Hauwa M., finance and operations lead, logistics company, Lagos",
  },
  {
    image: "portrait-4.webp",
    width: 800,
    height: 1067,
    crop: "148.44%",
    top: "-9.37%",
    quote:
      "As a freelancer I just needed to send clean invoices and know what I'd earned. CoreOne makes that simple, and my Tax ID details are already in place.",
    author: "Kelechi E., freelance designer, Yaba",
  },
] as const;

export function TestimonialsSection() {
  const {
    selection,
    root,
    inView,
    reducedMotion,
    running,
    interactionPaused,
    select,
    togglePaused,
    interactionProps,
  } = useTimedCarousel(stories.length);
  const selected = selection.index;
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next = index;
    if (event.key === "ArrowRight" || event.key === "ArrowDown")
      next = (index + 1) % stories.length;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp")
      next = (index + stories.length - 1) % stories.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = stories.length - 1;
    else return;
    event.preventDefault();
    select(next);
    buttons.current[next]?.focus();
  }
  return (
    <section
      id="testimonials"
      className={styles.section}
      aria-labelledby="testimonials-title"
    >
      <div className={styles.container}>
        <div className={styles.heading}>
          <p className={styles.badge} data-motion="roll">
            <img
              src="/assets/home/testimonials/dot.svg"
              width={8}
              height={8}
              alt=""
              loading="lazy"
            />
            What our users say
          </p>
          <h2 id="testimonials-title">
            <MotionText>People like you, using CoreOne</MotionText>
          </h2>
        </div>
        <div
          className={styles.stories}
          data-motion="rise"
          ref={root}
          role="region"
          aria-roledescription="carousel"
          aria-label="Customer stories"
          data-running={running}
          style={
            {
              "--story-duration": `${CAROUSEL_ROTATION_MS}ms`,
              "--story-transition": `${CAROUSEL_TRANSITION_MS}ms`,
            } as CSSProperties
          }
          {...interactionProps}
        >
          <div className={styles.portrait}>
            {stories.map((item, index) => {
              const active = index === selected;
              const leaving = index === selection.previous && !reducedMotion;
              return (
                <div
                  key={item.image}
                  className={`${styles.photoSlide} ${active ? styles.slideActive : leaving ? styles.slideLeaving : ""}`}
                  hidden={!active && !leaving}
                  aria-hidden={!active}
                  inert={!active}
                >
                  <Image
                    className={styles.photo}
                    src={`/assets/home/testimonials/${item.image}`}
                    width={item.width}
                    height={item.height}
                    sizes="(max-width: 767px) calc(100vw - 32px), (max-width: 1424px) 47vw, 668px"
                    alt="CoreOne customer portrait"
                    loading={inView ? "eager" : "lazy"}
                    style={{ height: item.crop, top: item.top }}
                  />
                </div>
              );
            })}
            <div className={styles.gradient} />
            <div className={styles.controls}>
              <div className={styles.progress} aria-hidden="true">
                {stories.map((item, index) => (
                  <span
                    key={item.image}
                    data-active={index === selected}
                    data-complete={index < selected}
                  >
                    <i key={selection.cycle} />
                  </span>
                ))}
              </div>
              <div
                className={styles.selectors}
                role="group"
                aria-label="Choose a customer story"
              >
                {stories.map((item, index) => (
                  <button
                    key={item.image}
                    type="button"
                    ref={(node) => {
                      buttons.current[index] = node;
                    }}
                    aria-label={`Show customer story ${index + 1}`}
                    aria-pressed={index === selected}
                    aria-controls="customer-story"
                    onClick={(event) => select(index, event.detail > 0)}
                    onKeyDown={(event) => navigate(event, index)}
                  >
                    <Image
                      src={`/assets/home/testimonials/${item.image}`}
                      width={item.width}
                      height={item.height}
                      sizes="53px"
                      alt=""
                      loading="lazy"
                    />
                  </button>
                ))}
              </div>
              {!reducedMotion && (
                <button
                  hidden
                  type="button"
                  data-rotation-control="true"
                  className={styles.rotationControl}
                  onClick={togglePaused}
                  aria-label={
                    interactionPaused
                      ? "Resume testimonial animations"
                      : "Pause testimonial animations"
                  }
                >
                  {interactionPaused ? "▶ Resume" : "Ⅱ Pause"}
                </button>
              )}
            </div>
          </div>
          <div
            className={styles.quoteCard}
            id="customer-story"
            aria-live={running ? "off" : "polite"}
            aria-atomic="true"
          >
            {stories.map((item, index) => {
              const active = index === selected;
              const leaving = index === selection.previous && !reducedMotion;
              return (
                <figure
                  key={item.image}
                  className={`${styles.quoteSlide} ${active ? styles.slideActive : leaving ? styles.slideLeaving : ""}`}
                  aria-hidden={!active}
                  inert={!active}
                  aria-label={`Story ${index + 1} of ${stories.length}`}
                >
                  <blockquote>
                    <p>{item.quote}</p>
                  </blockquote>
                  <figcaption>{item.author}</figcaption>
                </figure>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
