import { useId, type ReactNode } from "react";
import styles from "./index.module.css";

type AuthCardProps = {
  title: string;
  description?: string;
  // 入力欄の aria-describedby から説明を指すときに渡す
  descriptionId?: string;
  children: ReactNode;
};

export const AuthCard = ({ title, description, descriptionId, children }: AuthCardProps) => {
  const headingId = useId();

  return (
    <section className={styles["auth-card"]} aria-labelledby={headingId}>
      <h1 id={headingId} className={styles.heading}>
        {title}
      </h1>
      {description && (
        <p id={descriptionId} className={styles.description}>
          {description}
        </p>
      )}
      {children}
    </section>
  );
};
