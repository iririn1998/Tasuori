import * as v from "valibot";

export const MAX_WORKSPACES_PER_USER = 20;

const nameSchema = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(50));

const idPrefixSchema = v.pipe(v.string(), v.regex(/^[A-Z]{2,5}$/));

export const workspaceInputSchema = v.object({ name: nameSchema, idPrefix: idPrefixSchema });
