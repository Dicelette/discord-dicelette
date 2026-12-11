import { accountApi, userApi } from "@dicelette/api";

/** Where the user-config sections read and write: a server, or the account. */
export interface UserConfigApi {
	update: (data: Record<string, unknown>) => Promise<unknown>;
	validate: typeof accountApi.validateEntries;
}

export const guildConfigApi = (guildId: string): UserConfigApi => ({
	update: (data) => userApi.updateUserConfig(guildId, data),
	validate: (...args) => userApi.validateEntries(guildId, ...args),
});

export const accountConfigApi: UserConfigApi = {
	update: (data) => accountApi.update(data),
	validate: accountApi.validateEntries,
};
