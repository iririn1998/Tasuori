import { useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { login, type Credentials } from "../login.ts";

export const useLogin = () => {
  const navigate = useNavigate();
  const [isPending, setIsPending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>();

  const submit = async (credentials: Credentials) => {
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

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isPending) {
      return;
    }
    const formData = new FormData(event.currentTarget);
    const email = formData.get("email");
    const password = formData.get("password");
    if (typeof email !== "string" || typeof password !== "string") {
      return;
    }
    void submit({ email, password });
  };

  return { isPending, errorMessage, handleSubmit };
};
