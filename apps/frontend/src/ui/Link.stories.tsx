import preview from "../../.storybook/preview.tsx";
import { Link } from "./Link.tsx";

const meta = preview.meta({
  component: Link,
  args: { href: "#", children: "新規登録" },
});

export const Default = meta.story();
