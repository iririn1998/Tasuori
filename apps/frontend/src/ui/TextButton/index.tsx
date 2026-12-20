import { Button, type ButtonProps } from "react-aria-components";
import styles from "./index.module.css";

type TextButtonProps = Omit<ButtonProps, "className" | "style">;

export const TextButton = (props: TextButtonProps) => {
  return <Button {...props} className={styles["text-button"]} />;
};
