import { revalidateLogic, useForm, useStore } from "@tanstack/react-form";
import * as v from "valibot";
import { membersQuery } from "@/api/membersQuery.ts";
import { ApiError } from "@/api/requestApi.ts";
import { workspacesQuery } from "@/api/workspacesQuery.ts";
import { useSnackbar } from "@/hooks/useSnackbar.ts";
import { queryClient } from "@/queryClient.ts";
import { createInvitation } from "../api/invitations.ts";
import { invitationSchema, type InvitationValues } from "../schema/invitationSchema.ts";

const defaultValues: InvitationValues = { email: "" };

const conflictMessages = new Map([
  // 誰のアドレスかは伝えない
  ["ALREADY_MEMBER", "このメールアドレスの人は、すでにチームに参加しています。"],
  ["ALREADY_INVITED", "このメールアドレスは、すでに招待しています。"],
  ["SEATS_FULL", "チームの定員に達しているため、招待できません。"],
]);

const errorMessageOf = (error: unknown) => {
  if (error instanceof ApiError && error.status === 429) {
    return "招待する回数が多すぎます。時間をおいて再度お試しください。";
  }
  const conflictMessage =
    error instanceof ApiError && error.code ? conflictMessages.get(error.code) : undefined;
  return conflictMessage ?? "招待できませんでした。時間をおいて再度お試しください。";
};

export const useInvitationForm = (workspaceId: string) => {
  const { showSnackbar } = useSnackbar();
  const { queryKey } = membersQuery(workspaceId);

  const onSubmit = async ({ email }: InvitationValues) => {
    try {
      await createInvitation(workspaceId, email);
    } catch (error) {
      showSnackbar({ status: "error", message: errorMessageOf(error) });
      if (error instanceof ApiError && error.status === 404) {
        // チームから外れていれば、所属チームの一覧を取り直すと画面が切り替わる
        await queryClient.invalidateQueries({ queryKey: workspacesQuery.queryKey });
      } else if (error instanceof ApiError && error.status === 409) {
        // ほかの人の操作で、表示中のメンバーや招待が古くなっている
        await queryClient.invalidateQueries({ queryKey });
      }
      return;
    }
    form.reset();
    showSnackbar({
      status: "success",
      message: "招待しました。招待メールは送られないので、相手に直接伝えてください。",
    });
    await queryClient.invalidateQueries({ queryKey });
  };

  const form = useForm({
    defaultValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: invitationSchema },
    onSubmit: ({ value }) => onSubmit(v.parse(invitationSchema, value)),
  });

  const isPending = useStore(form.store, (state) => state.isSubmitting);

  return { form, isPending };
};
