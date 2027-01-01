import { normalizeEmail } from "../invitations/email.ts";
import type { UserDirectory, UserProfile } from "../users/directory.ts";

export type FakeUser = UserProfile & { verifiedEmails?: string[] };

// Clerk の代わりに、渡したユーザーを返す。users は呼び出しのたびに読むので、テストの途中で書き換えてよい
export const createFakeUserDirectory = (users: Record<string, FakeUser> = {}): UserDirectory => ({
  getProfiles: async (userIds) =>
    new Map(
      userIds.flatMap((id) => {
        const user = users[id];
        return user ? [[id, { name: user.name, imageUrl: user.imageUrl }] as const] : [];
      }),
    ),
  getVerifiedEmails: async (userIds) => userIds.flatMap((id) => users[id]?.verifiedEmails ?? []),
  getIdsByVerifiedEmail: async (email) =>
    Object.keys(users).filter((id) =>
      users[id].verifiedEmails?.map(normalizeEmail).includes(normalizeEmail(email)),
    ),
});
