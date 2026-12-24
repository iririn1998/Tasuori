import { SearchIcon, XIcon } from "lucide-react";
import {
  Input,
  SearchField as AriaSearchField,
  type SearchFieldProps as AriaSearchFieldProps,
} from "react-aria-components";
import { IconButton } from "@/ui/IconButton/index.tsx";
import styles from "./index.module.css";

type SearchFieldProps = Omit<AriaSearchFieldProps, "children" | "className" | "style"> & {
  "aria-label": string;
  placeholder?: string;
};

export const SearchField = ({ placeholder, ...props }: SearchFieldProps) => {
  return (
    <AriaSearchField {...props} className={styles["search-field"]}>
      {({ isEmpty }) => (
        <>
          <SearchIcon aria-hidden className={styles.icon} />
          <Input placeholder={placeholder} className={styles.input} />
          {!isEmpty && (
            <div className={styles.clear}>
              <IconButton icon={XIcon} variant="tertiary" size="small" />
            </div>
          )}
        </>
      )}
    </AriaSearchField>
  );
};
