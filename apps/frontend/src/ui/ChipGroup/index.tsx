import { XIcon } from "lucide-react";
import { Tag, TagGroup, TagList } from "react-aria-components";
import { IconButton } from "@/ui/IconButton/index.tsx";
import styles from "./index.module.css";

type ChipGroupProps<T extends string> = {
  "aria-label": string;
  items: { id: T; label: string }[];
  onRemove: (id: T) => void;
};

export const ChipGroup = <T extends string>({ items, onRemove, ...props }: ChipGroupProps<T>) => {
  return (
    <TagGroup {...props} onRemove={([id]) => onRemove(id as T)}>
      <TagList items={items} className={styles["chip-list"]}>
        {({ label }) => (
          <Tag textValue={label} className={styles.chip}>
            {label}
            <IconButton slot="remove" icon={XIcon} variant="tertiary" size="small" />
          </Tag>
        )}
      </TagList>
    </TagGroup>
  );
};
