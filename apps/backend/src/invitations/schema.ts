import * as v from "valibot";

export const INVITATION_TTL_DAYS = 7;

export const invitationInputSchema = v.object({
  email: v.pipe(v.string(), v.trim(), v.toLowerCase(), v.maxLength(254), v.email()),
});
