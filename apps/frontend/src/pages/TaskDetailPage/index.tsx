import { useNavigate } from "@tanstack/react-router";
import { sortBy } from "es-toolkit";
import { useToday } from "@/hooks/useToday.ts";
import type { TaskActions, TaskSyncStatus, Workspace } from "@/types/workspace.ts";
import { TextLink } from "@/ui/TextLink/index.tsx";
import { formatDisplayId } from "@/utils/formatDisplayId.ts";
import { ChildTasks } from "./components/ChildTasks/index.tsx";
import { DetailHeader } from "./components/DetailHeader/index.tsx";
import { SyncNotice } from "./components/SyncNotice/index.tsx";
import { TaskDates } from "./components/TaskDates/index.tsx";
import { TaskMissing } from "./components/TaskMissing/index.tsx";
import { TaskProperties } from "./components/TaskProperties/index.tsx";
import { TitleField } from "./components/TitleField/index.tsx";
import { getAncestors } from "./getAncestors.ts";
import { useEscapeKey } from "./hooks/useEscapeKey.ts";
import { useTaskLink } from "./hooks/useTaskLink.ts";
import { useTaskListLink } from "./hooks/useTaskListLink.ts";
import styles from "./index.module.css";

const MAX_DEPTH = 3;

type TaskDetailPageProps = {
  taskId: string;
  workspace: Workspace;
  actions: TaskActions;
  syncStatus: TaskSyncStatus;
};

export const TaskDetailPage = ({ taskId, workspace, actions, syncStatus }: TaskDetailPageProps) => {
  const today = useToday();
  const taskListLink = useTaskListLink(workspace.id);
  const taskLink = useTaskLink(workspace.id);
  const navigate = useNavigate();
  useEscapeKey(() => void navigate(taskListLink));

  const { id: workspaceId, name, idPrefix, members, tasks } = workspace;
  const task = tasks.find(({ id }) => id === taskId);

  if (!task) {
    return <TaskMissing workspaceId={workspaceId} />;
  }

  const ancestors = getAncestors(tasks, task);
  const parent = ancestors.at(0);
  const canAddChild = ancestors.length + 1 < MAX_DEPTH;
  const childTasks = sortBy(
    tasks.filter(({ parentTaskId }) => parentTaskId === taskId),
    ["sortKey", "id"],
  );

  return (
    <div className={styles["task-detail-page"]}>
      <DetailHeader
        workspaceId={workspaceId}
        workspaceName={name}
        displayId={formatDisplayId(task.displayId, idPrefix)}
        title={task.title}
        isDisabled={syncStatus.isReadOnly}
        onDelete={() => actions.deleteTask(taskId)}
      />
      <SyncNotice taskId={taskId} syncStatus={syncStatus} />
      <div className={styles.content}>
        <div className={styles.title}>
          {parent && (
            <p className={styles.parent}>
              親タスク <TextLink {...taskLink(parent.id)}>{parent.title}</TextLink>
            </p>
          )}
          <TitleField
            title={task.title}
            isDisabled={syncStatus.isReadOnly}
            onSave={(title) => actions.updateTask(taskId, { title })}
          />
        </div>
        <TaskProperties
          task={task}
          members={members}
          today={today}
          isDisabled={syncStatus.isReadOnly}
          onChange={(changes) => actions.updateTask(taskId, changes)}
        />
        {(canAddChild || childTasks.length > 0) && (
          <ChildTasks
            workspaceId={workspaceId}
            tasks={childTasks}
            idPrefix={idPrefix}
            canAdd={canAddChild}
            isDisabled={syncStatus.isReadOnly}
            onAdd={(title) => actions.addTask({ title, parentTaskId: taskId })}
          />
        )}
        <TaskDates task={task} members={members} />
      </div>
    </div>
  );
};
