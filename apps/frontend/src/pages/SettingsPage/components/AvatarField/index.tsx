import { useId, useRef } from "react";
import type { UserResource } from "@clerk/react/types";
import { FileTrigger } from "react-aria-components";
import { Button } from "@/ui/Button/index.tsx";
import { useAvatar } from "../../hooks/useAvatar.ts";
import { AVATAR_MAX_SIZE_MB, AVATAR_MIME_TYPES } from "../../schema/avatarSchema.ts";
import styles from "./index.module.css";

type AvatarFieldProps = {
  user: UserResource;
};

export const AvatarField = ({ user }: AvatarFieldProps) => {
  const headingId = useId();
  const descriptionId = useId();
  const changeButtonRef = useRef<HTMLButtonElement>(null);
  const { changeAvatar, isChanging, removeAvatar, isRemoving } = useAvatar(user);

  // 削除が終わるとボタンが消えるため、フォーカスが残っていれば変更ボタンへ移す
  const keepFocus = (button: HTMLButtonElement) => () => {
    if (button === document.activeElement) {
      changeButtonRef.current?.focus();
    }
  };

  return (
    <section aria-labelledby={headingId} className={styles["avatar-field"]}>
      <h2 id={headingId} className={styles.heading}>
        アイコン画像
      </h2>
      <img src={user.imageUrl} alt="現在のアイコン画像" className={styles.avatar} />
      <div className={styles.control}>
        <div className={styles.actions}>
          <FileTrigger
            acceptedFileTypes={AVATAR_MIME_TYPES}
            onSelect={(files) => {
              const file = files?.[0];
              if (file) {
                void changeAvatar(file);
              }
            }}
          >
            <Button
              ref={changeButtonRef}
              variant="secondary"
              aria-describedby={descriptionId}
              isPending={isChanging}
            >
              画像を変更
            </Button>
          </FileTrigger>
          {user.hasImage && (
            <Button
              ref={keepFocus}
              variant="tertiary"
              isPending={isRemoving}
              isDisabled={isChanging}
              onPress={() => void removeAvatar()}
            >
              画像を削除
            </Button>
          )}
        </div>
        <p id={descriptionId} className={styles.description}>
          PNG・JPEG・GIF・WebP、{AVATAR_MAX_SIZE_MB}MB まで
        </p>
      </div>
    </section>
  );
};
