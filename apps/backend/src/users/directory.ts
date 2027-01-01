import { createClerkClient, type User } from "@clerk/backend";
import { normalizeEmail } from "../invitations/email.ts";

export type UserProfile = { name: string | null; imageUrl: string | null };

// Clerk でアカウントが消されたなどで見つからない人
export const missingProfile: UserProfile = { name: null, imageUrl: null };

// Clerk のユーザー情報のうち、チームと招待で使うもの。テストでは差し替える
export type UserDirectory = {
  getProfiles: (userIds: string[]) => Promise<Map<string, UserProfile>>;
  getVerifiedEmails: (userIds: string[]) => Promise<string[]>;
  getIdsByVerifiedEmail: (email: string) => Promise<string[]>;
};

const verifiedEmailsOf = (user: User) =>
  user.emailAddresses
    .filter((email) => email.verification?.status === "verified")
    .map((email) => email.emailAddress);

export const createClerkUserDirectory = (options: {
  secretKey: string;
  apiUrl?: string;
}): UserDirectory => {
  const clerk = createClerkClient(options);

  // getUserList は件数を数える問い合わせも送るので使わない。limit の初期値は 10 で、
  // userId が空だと絞り込みなしで全員を返すため、必ず人数を渡し、空なら問い合わせない
  const getUsers = async (userIds: string[]) => {
    const ids = [...new Set(userIds)];
    if (ids.length === 0) {
      return [];
    }
    const { data } = await clerk.users.getUserListWithoutCount({ userId: ids, limit: ids.length });
    return data;
  };

  return {
    getProfiles: async (userIds) =>
      new Map(
        (await getUsers(userIds)).map((user) => [
          user.id,
          { name: user.firstName, imageUrl: user.imageUrl },
        ]),
      ),
    getVerifiedEmails: async (userIds) => (await getUsers(userIds)).flatMap(verifiedEmailsOf),
    // Clerk は、確認していないだけの人も返す。その人数で本人が漏れないよう、limit を増やす
    getIdsByVerifiedEmail: async (email) => {
      const normalizedEmail = normalizeEmail(email);
      if (!normalizedEmail) {
        return [];
      }
      const { data } = await clerk.users.getUserListWithoutCount({
        emailAddress: [normalizedEmail],
        limit: 100,
      });
      return data
        .filter((user) => verifiedEmailsOf(user).map(normalizeEmail).includes(normalizedEmail))
        .map(({ id }) => id);
    },
  };
};
