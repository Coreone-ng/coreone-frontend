import styles from "./Loading.module.css";

export type LoadingVariant =
  | "progress"
  | "summary"
  | "table"
  | "report"
  | "document"
  | "details"
  | "form"
  | "navigation";

function Summary() {
  return (
    <div className={styles.summary}>
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i}>
          <span className={styles.line} />
          <span className={styles.value} />
        </div>
      ))}
    </div>
  );
}

function Rows() {
  return (
    <div className={styles.table}>
      {Array.from({ length: 6 }, (_, i) => (
        <div className={styles.row} key={i}>
          <span className={styles.line} />
          <span className={styles.line} />
          <span className={styles.line} />
          <span className={styles.line} />
          <span className={styles.line} />
        </div>
      ))}
    </div>
  );
}

function Placeholder({ variant }: { variant: LoadingVariant }) {
  switch (variant) {
    case "progress":
      return <div className={styles.progress} />;
    case "summary":
      return <Summary />;
    case "table":
      return <Rows />;
    case "report":
      return (
        <>
          <Summary />
          <Rows />
        </>
      );
    case "document":
      return (
        <div className={styles.paper}>
          <span className={styles.value} />
          <span className={styles.line} />
          <Rows />
          <span className={styles.value} />
        </div>
      );
    case "details":
      return (
        <div className={styles.details}>
          <span className={styles.value} />
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i}>
              <span className={styles.line} />
              <span className={styles.line} />
            </div>
          ))}
        </div>
      );
    case "form":
      return (
        <div className={styles.form}>
          <span className={styles.value} />
          <span className={styles.line} />
          <span className={styles.field} />
          <span className={styles.field} />
          <span className={styles.field} />
        </div>
      );
    case "navigation":
      return (
        <div className={styles.navigation}>
          <span className={styles.field} />
          {Array.from({ length: 8 }, (_, i) => (
            <span key={i} className={styles.line} />
          ))}
        </div>
      );
  }
}

export function Loading({
  variant,
  label,
}: {
  variant: LoadingVariant;
  label: string;
}) {
  return (
    <div role="status" className={styles.loading}>
      <span className="sr-only">{label}</span>
      <div className={styles.placeholder} aria-hidden="true">
        <Placeholder variant={variant} />
      </div>
    </div>
  );
}
