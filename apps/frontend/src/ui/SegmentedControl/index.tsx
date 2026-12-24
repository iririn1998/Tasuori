import type { LucideIcon } from "lucide-react";
import { ToggleButton, ToggleButtonGroup } from "react-aria-components";
import styles from "./index.module.css";

type SegmentedControlItem<T extends string> = {
  id: T;
  label: string;
  icon: LucideIcon;
};

type SegmentedControlProps<T extends string> = {
  "aria-label": string;
  items: SegmentedControlItem<T>[];
  value: T;
  onChange: (value: T) => void;
};

export const SegmentedControl = <T extends string>({
  items,
  value,
  onChange,
  ...props
}: SegmentedControlProps<T>) => {
  return (
    <ToggleButtonGroup
      {...props}
      disallowEmptySelection
      selectedKeys={[value]}
      onSelectionChange={([key]) => onChange(key as T)}
      className={styles["segmented-control"]}
    >
      {items.map(({ id, label, icon: Icon }) => (
        <ToggleButton key={id} id={id} className={styles.segment}>
          <Icon aria-hidden className={styles.icon} />
          {label}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
};
