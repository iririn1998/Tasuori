import { AuthLayout } from "@/layouts/AuthLayout/index.tsx";
import { NicknameForm } from "./components/NicknameForm/index.tsx";

export const AccountSetupPage = () => {
  return (
    <AuthLayout>
      <NicknameForm />
    </AuthLayout>
  );
};
