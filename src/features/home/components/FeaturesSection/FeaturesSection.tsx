import { MotionText } from "../ScrollMotion/ScrollMotion";
import { Container } from "@/components/ui/Container/Container";
import { Action } from "@/components/ui/Action/Action";
import {
  Eyebrow,
  SectionHeading,
} from "@/components/ui/SectionHeading/SectionHeading";
import { site } from "@/config/site";
import { FeatureTabs } from "./FeatureTabs";
import styles from "./FeaturesSection.module.css";

export function FeaturesSection() {
  return (
    <section
      id="features"
      className={styles.section}
      aria-labelledby="features-title"
    >
      <Container>
        <div className={styles.intro}>
          <div>
            <Eyebrow>
              <span data-motion="roll" style={{ display: "inline-block" }}>
                One connected view
              </span>
            </Eyebrow>
            <SectionHeading id="features-title">
              <MotionText>
                Manage everything
                <br />
                in one place.
              </MotionText>
            </SectionHeading>
          </div>
          <div
            className={styles.summary}
            data-motion="rise"
            style={{ "--motion-delay": "160ms" } as React.CSSProperties}
          >
            <p>
              Less time chasing numbers. More confidence in the decisions right
              in front of you.
            </p>
            <Action href={site.destinations.signup} arrow>
              Get Started
            </Action>
          </div>
        </div>
        <FeatureTabs />
      </Container>
    </section>
  );
}
