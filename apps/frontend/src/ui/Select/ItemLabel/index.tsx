import styles from "./index.module.css";

type ItemLabelProps = {
  label: string;
  color?: string;
};

export const ItemLabel = ({ label, color }: ItemLabelProps) => {
  if (!color) {
    return label;
  }

  return (
    <span className={styles["item-label"]}>
      <span style={{ backgroundColor: color }} className={styles.dot} />
      {label}
    </span>
  );
};
