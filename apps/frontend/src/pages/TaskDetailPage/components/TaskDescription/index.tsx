import { useId } from "react";
import type { XmlFragment } from "yjs";
import { RichTextEditor } from "@/ui/RichTextEditor/index.tsx";
import styles from "./index.module.css";

type TaskDescriptionProps = {
  fragment: XmlFragment | null;
};

export const TaskDescription = ({ fragment }: TaskDescriptionProps) => {
  const headingId = useId();

  return (
    <section aria-labelledby={headingId} className={styles["task-description"]}>
      <h2 id={headingId} className={styles.heading}>
        詳細
      </h2>
      {fragment ? (
        <RichTextEditor aria-label="詳細" fragment={fragment} />
      ) : (
        <p className={styles.pending}>本文を取得しています。取得が終わるまで編集できません。</p>
      )}
    </section>
  );
};
