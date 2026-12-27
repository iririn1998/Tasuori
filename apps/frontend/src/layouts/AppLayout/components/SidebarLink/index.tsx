import { createLink, type LinkComponent } from "@tanstack/react-router";
import { Anchor } from "./Anchor/index.tsx";

const AnchorLink = createLink(Anchor);

// 絞り込み中も選択中と示し、詳細画面ではどちらも選択中にしない
const activeOptions = { exact: true, includeSearch: false };

export const SidebarLink: LinkComponent<typeof Anchor> = (props) => {
  return <AnchorLink activeOptions={activeOptions} {...props} />;
};
