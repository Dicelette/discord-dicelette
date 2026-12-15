import type { AddressInfo } from "node:net";
import type { GuildData, Settings, UserSettings } from "@dicelette/types";
import Enmap from "enmap";
import express, { type Router } from "express";
import type { BotGuild, DashboardDeps } from "../types";

export const GUILD_ID = "100000000000000001";
export const ADMIN_ID = "200000000000000001";
export const MANAGER_ID = "200000000000000002";
export const CHANNEL_ID = "300000000000000001";

const ADMINISTRATOR = BigInt(0x8);
const MANAGE_GUILD = BigInt(0x20);

function botGuild(): BotGuild {
	return {
		name: "Test",
		icon: null,
		channels: [],
		roles: [],
		fetchMember: async (userId) => ({
			roleIds: [],
			hasPermission: (flag) =>
				userId === ADMIN_ID
					? flag === ADMINISTRATOR || flag === MANAGE_GUILD
					: flag === MANAGE_GUILD,
		}),
		memberCanAccessChannel: async () => true,
		fetchMemberName: async () => null,
		fetchMemberAvatar: async () => null,
	};
}

/** Mock dependencies: one guild, an administrator and a member with Manage Server. */
export function mockDeps() {
	const settings = new Enmap({ inMemory: true }) as unknown as Settings;
	settings.set(GUILD_ID, { templateID: {}, user: {} } as unknown as GuildData);
	const userSettings = new Enmap({ inMemory: true }) as unknown as Enmap<UserSettings>;
	const guild = botGuild();
	return {
		settings,
		userSettings,
		botGuilds: {
			has: (id: string) => id === GUILD_ID,
			get: (id: string) => (id === GUILD_ID ? guild : undefined),
		},
	} as unknown as DashboardDeps;
}

/** Serves `router` under `/api/guilds/:guildId{mount}`, authenticated as `userId`. */
export async function serve(router: Router, userId: string, mount = "") {
	const app = express();
	app.use(express.json());
	app.use((req, _res, next) => {
		req.auth = { userId, user: {} as never, accessToken: "", refreshToken: "" };
		next();
	});
	app.use(`/api/guilds/:guildId${mount}`, router);
	const server = app.listen(0);
	await new Promise((resolve) => server.once("listening", resolve));
	const { port } = server.address() as AddressInfo;
	const request = async (method: string, path: string, body?: unknown) => {
		const res = await fetch(
			`http://127.0.0.1:${port}/api/guilds/${GUILD_ID}${mount}${path}`,
			{
				method,
				headers: { "content-type": "application/json" },
				body: body === undefined ? undefined : JSON.stringify(body),
			}
		);
		return { status: res.status, body: await res.json() };
	};
	return { request, close: () => server.close() };
}
