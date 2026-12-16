import type { ReactNode } from "react";
import styles from "./ProductHero.module.css";
import layout from "../MarketingPage/MarketingPage.module.css";
export function ProductHero({
  badge,
  title,
  description,
  children,
  variant = "default",
}: {
  badge: string;
  title: string;
  description: string;
  children?: ReactNode;
  variant?: "default" | "features" | "faq";
}) {
  return (
    <section
      className={`${styles.hero} ${styles[variant]} ${variant === "features" ? layout.pattern : ""}`}
      aria-labelledby="page-title"
    >
      <div className={styles.container}>
        <span className={styles.badge}>{badge}</span>
        <h1 id="page-title">{title}</h1>
        <picture>
          {variant === "features" && (
            <source
              media="(max-width: 767px)"
              srcSet="/assets/website/features-underline-mobile.svg"
            />
          )}
          <img
            className={styles.underline}
            src="/assets/website/30_14654.svg"
            width={709}
            height={16}
            alt=""
          />
        </picture>
        <p className={styles.description}>{description}</p>
        {children && <div className={styles.actions}>{children}</div>}
      </div>
    </section>
  );
}
