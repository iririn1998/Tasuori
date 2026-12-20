import { createFileRoute } from "@tanstack/react-router";

const SignupPage = () => {
  return <div></div>;
};

export const Route = createFileRoute("/_guest/signup")({
  component: SignupPage,
});
