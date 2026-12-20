import { useUser } from "@clerk/react";
import Logo from "@/assets/logo.svg?react";
import LogoutIcon from "@/assets/logout.svg?react";
import { IconButton } from "@/ui/IconButton/index.tsx";
import { useLogout } from "../../hooks/useLogout.ts";
import styles from "./index.module.css";

export const Sidebar = () => {
  const { user } = useUser();
  const { logout, isSigningOut } = useLogout();
  const nickname = user?.firstName;
  const email = user?.primaryEmailAddress?.emailAddress;

  return (
    <header className={styles["app-sidebar"]}>
      <Logo className={styles.logo} />
      <div className={styles["sidebar-account"]}>
        {user && <img src={user.imageUrl} alt="" className={styles.avatar} />}
        <div className={styles.identity}>
          {nickname && <p className={styles.nickname}>{nickname}</p>}
          {email && <p className={styles.email}>{email}</p>}
        </div>
        <IconButton
          icon={LogoutIcon}
          aria-label="ログアウト"
          variant="tertiary"
          isPending={isSigningOut}
          onPress={() => void logout()}
        />
      </div>
    </header>
  );
};
