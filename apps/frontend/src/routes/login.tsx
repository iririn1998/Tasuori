import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { LoginPage } from "../pages/LoginPage/index.tsx";
import { login, type Credentials } from "../pages/LoginPage/login.ts";

const LoginRoute = () => {
  const navigate = useNavigate();
  const [isPending, setIsPending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>();

  const handleSubmit = async (credentials: Credentials) => {
    setIsPending(true);
    setErrorMessage(undefined);
    const result = await login(credentials);
    if (result.ok) {
      await navigate({ to: "/" });
      return;
    }
    setIsPending(false);
    setErrorMessage(result.message);
  };

  return (
    <LoginPage
      onSubmit={(credentials) => void handleSubmit(credentials)}
      isPending={isPending}
      errorMessage={errorMessage}
    />
  );
};

export const Route = createFileRoute("/login")({
  component: LoginRoute,
});
