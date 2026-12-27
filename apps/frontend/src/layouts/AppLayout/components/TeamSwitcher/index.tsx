import { useNavigate } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
import { invitationsQuery } from "@/api/invitationsQuery.ts";
import type { WorkspaceSummary } from "@/api/workspaces.ts";
import { queryClient } from "@/queryClient.ts";
import { Menu } from "@/ui/Menu/index.tsx";

type TeamSwitcherProps = {
  workspaces: WorkspaceSummary[];
  // 所属チームがないときと、所属していないチームの URL では undefined
  current: WorkspaceSummary | undefined;
};

export const TeamSwitcher = ({ workspaces, current }: TeamSwitcherProps) => {
  const navigate = useNavigate();

  return (
    <Menu
      trigger={<Menu.Trigger>{current?.name ?? "チームを選択"}</Menu.Trigger>}
      onOpenChange={(isOpen) => {
        // 「招待した」と連絡を受けた人が、開いたままのタブでも招待に気づけるようにする
        if (isOpen) {
          void queryClient.invalidateQueries({ queryKey: invitationsQuery.queryKey });
        }
      }}
    >
      {workspaces.length > 0 && (
        <>
          <Menu.Section
            aria-label="所属チーム"
            selectionMode="single"
            selectedKeys={current ? [current.id] : []}
          >
            {workspaces.map(({ id, name }) => (
              <Menu.Item
                key={id}
                id={id}
                // 担当者やタグの絞り込みはチームごとに違うため、引き継がない
                onAction={() =>
                  void navigate({ to: "/teams/$workspaceId/tasks", params: { workspaceId: id } })
                }
              >
                {name}
              </Menu.Item>
            ))}
          </Menu.Section>
          <Menu.Separator />
        </>
      )}
      <Menu.Item icon={PlusIcon} onAction={() => void navigate({ to: "/teams/new" })}>
        チームを作成
      </Menu.Item>
    </Menu>
  );
};
