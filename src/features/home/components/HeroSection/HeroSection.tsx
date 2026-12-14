import { MotionText } from "../ScrollMotion/ScrollMotion";
import { Action } from "@/components/ui/Action/Action";
import { site } from "@/config/site";
import { DeviceMockups } from "../DeviceMockups/DeviceMockups";
import styles from "./HeroSection.module.css";

export function HeroSection() {
  return (
    <section className={styles.hero} aria-labelledby="hero-title">
      <div className={styles.mobilePattern} aria-hidden="true">
        <img
          src="/assets/home/mobile/hero-grid-vertical.svg"
          width={960}
          height={1440}
          alt=""
        />
        <img
          src="/assets/home/mobile/hero-grid-horizontal.svg"
          width={960}
          height={1440}
          alt=""
        />
      </div>
      <div className={styles.stage}>
        <div className={styles.content}>
          <div className={styles.copy}>
            <div className={styles.badge} data-motion="roll">
              <span>Accounting</span>
              <span>Made clearer</span>
            </div>
            <div className={styles.title}>
              <h1 id="hero-title">
                <MotionText>
                  Smart, simple <br className={styles.mobileBreak} />
                  accounting <br className={styles.mobileBreak} />
                  for modern <br className={styles.mobileBreak} />
                  businesses.
                </MotionText>
              </h1>
              <img
                data-motion="draw"
                src="/assets/home/5-10/f5dc1.svg"
                width={709}
                height={16.2521}
                alt=""
              />
            </div>
            <p className={styles.support}>
              <MotionText delay={160}>
                Track invoices, manage expenses, connect your bank accounts and
                run reports, all from one place, built around proper
                double-entry accounting.
              </MotionText>
            </p>
            <div
              className={styles.actions}
              data-motion="rise"
              style={{ "--motion-delay": "280ms" } as React.CSSProperties}
            >
              <Action href={site.destinations.signup} arrow>
                Start Free
              </Action>
              <Action
                href={site.destinations.demoVideo ?? "#features"}
                variant="secondary"
              >
                <img
                  src="/assets/home/5-10/71096.svg"
                  width={24}
                  height={24}
                  alt=""
                />
                See How It Works
              </Action>
            </div>
          </div>
          <div
            className={styles.art}
            data-motion="rise"
            style={{ "--motion-delay": "200ms" } as React.CSSProperties}
          >
            <DeviceMockups
              desktop="/assets/home/5-10/caf37.png"
              mobile="/assets/home/5-10/3ba8a.png"
              mobileOnly
              priority
            />
          </div>
        </div>
      </div>
    </section>
  );
}
