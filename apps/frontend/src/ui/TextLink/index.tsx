import { createLink, type LinkComponent } from "@tanstack/react-router";
import { Anchor } from "./Anchor/index.tsx";

const AnchorLink = createLink(Anchor);

export const TextLink: LinkComponent<typeof Anchor> = (props) => {
  return <AnchorLink {...props} />;
};
