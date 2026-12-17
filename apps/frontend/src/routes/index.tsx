import { createFileRoute } from "@tanstack/react-router";

const IndexPage = () => {
  return <div></div>;
};

export const Route = createFileRoute("/")({
  component: IndexPage,
});
