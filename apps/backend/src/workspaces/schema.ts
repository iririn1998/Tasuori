import * as v from "valibot";

export const MAX_WORKSPACES_PER_USER = 20;

const nameSchema = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(50));

const idPrefixSchema = v.pipe(v.string(), v.regex(/^[A-Z]{2,5}$/));

export const workspaceInputSchema = v.object({ name: nameSchema, idPrefix: idPrefixSchema });

export const workspaceUpdateSchema = v.pipe(
  v.partial(workspaceInputSchema),
  v.check(({ name, idPrefix }) => name !== undefined || idPrefix !== undefined),
);

// 削除の確認で手入力されたチーム名。前後の空白は、保存するときと同じく除いて比べる
export const workspaceDeletionSchema = v.object({
  name: v.pipe(v.string(), v.trim(), v.nonEmpty()),
});
