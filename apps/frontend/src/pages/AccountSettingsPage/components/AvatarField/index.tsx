import { useId } from "react";
import { FileTrigger } from "react-aria-components";
import { Button } from "@/ui/Button/index.tsx";
import { useAvatar } from "../../hooks/useAvatar.ts";
import { AVATAR_MAX_SIZE_MB, AVATAR_MIME_TYPES } from "../../schema/avatarSchema.ts";
import styles from "./index.module.css";

export const AvatarField = () => {
  const labelId = useId();
  const descriptionId = useId();
  const { imageUrl, hasImage, upload, isUploading, remove, isRemoving } = useAvatar();

  return (
    <div
      role="group"
      aria-labelledby={labelId}
      aria-describedby={descriptionId}
      className={styles["avatar-field"]}
    >
      <p id={labelId} className={styles.label}>
        アイコン
      </p>
      <div className={styles.control}>
        <img src={imageUrl} alt="" className={styles.avatar} />
        <FileTrigger
          acceptedFileTypes={AVATAR_MIME_TYPES}
          onSelect={(files) => {
            const file = files?.[0];
            if (file) {
              void upload(file);
            }
          }}
        >
          <Button variant="secondary" isPending={isUploading} isDisabled={isRemoving}>
            画像を選択
          </Button>
        </FileTrigger>
        {hasImage && (
          <Button
            variant="tertiary"
            isPending={isRemoving}
            isDisabled={isUploading}
            onPress={() => void remove()}
          >
            画像を削除
          </Button>
        )}
      </div>
      <p id={descriptionId} className={styles.description}>
        JPEG・PNG・GIF・WebP（{AVATAR_MAX_SIZE_MB} MB まで）
      </p>
    </div>
  );
};
