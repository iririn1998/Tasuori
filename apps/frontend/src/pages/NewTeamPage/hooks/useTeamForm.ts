import { revalidateLogic, useForm, useStore } from "@tanstack/react-form";
import { useNavigate } from "@tanstack/react-router";
import * as v from "valibot";
import { ApiError } from "@/api/requestApi.ts";
import { MAX_WORKSPACES_PER_USER } from "@/api/workspaces.ts";
import { workspacesQuery } from "@/api/workspacesQuery.ts";
import { useSnackbar } from "@/hooks/useSnackbar.ts";
import { queryClient } from "@/queryClient.ts";
import { createWorkspace } from "../api/createWorkspace.ts";
import { teamSchema, type TeamValues } from "../schema/teamSchema.ts";

const defaultValues: TeamValues = { name: "", idPrefix: "" };

const errorMessageOf = (error: unknown) => {
  if (error instanceof ApiError && error.code === "WORKSPACE_LIMIT_REACHED") {
    return `参加できるチームは ${MAX_WORKSPACES_PER_USER} までです。新しく作るには、ほかのチームから抜けてください。`;
  }
  if (error instanceof ApiError && error.status === 429) {
    return "チームを作る回数が多すぎます。時間をおいて再度お試しください。";
  }
  return "チームを作成できませんでした。時間をおいて再度お試しください。";
};

export const useTeamForm = () => {
  const navigate = useNavigate();
  const { showSnackbar } = useSnackbar();

  const onSubmit = async (values: TeamValues) => {
    try {
      const workspace = await createWorkspace(values);
      // 開く前に一覧へ加え、所属の確認で見つからないことがないようにする
      queryClient.setQueryData(
        workspacesQuery.queryKey,
        (workspaces) => workspaces && [...workspaces, workspace],
      );
      await navigate({ to: "/teams/$workspaceId/tasks", params: { workspaceId: workspace.id } });
    } catch (error) {
      showSnackbar({ status: "error", message: errorMessageOf(error) });
    }
  };

  const form = useForm({
    defaultValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: teamSchema },
    onSubmit: ({ value }) => onSubmit(v.parse(teamSchema, value)),
  });

  const isPending = useStore(form.store, (state) => state.isSubmitting);

  return { form, isPending };
};
