import { useQuery } from "@tanstack/react-query";
import { MailIcon } from "lucide-react";
import { invitationsQuery } from "@/api/invitationsQuery.ts";
import { SidebarLink } from "../SidebarLink/index.tsx";

// 非表示にした招待だけのときも、再表示できるようリンクは残し、件数は出さない
export const InvitationsLink = () => {
  const { data: invitations = [] } = useQuery(invitationsQuery);
  const activeCount = invitations.filter(({ dismissed }) => !dismissed).length;

  if (invitations.length === 0) {
    return null;
  }

  return (
    <SidebarLink to="/invitations" icon={MailIcon}>
      届いた招待{activeCount > 0 && `（${activeCount} 件）`}
    </SidebarLink>
  );
};
