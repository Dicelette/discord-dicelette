import {
	type AccountSettings,
	type ApiAccountCharacter,
	type ApiAccountData,
	type ApiImportSources,
	storeAt,
	USER_OPTION_KEYS,
} from "@dicelette/types";
import { mapConcurrent } from "@dicelette/utils";
import type { Request, Response } from "express";
import { Router } from "express";
import { listUserCharacters } from "./guilds/characters";
import type { DashboardDeps } from "./types";
import { applyUserConfig, validateUserEntries } from "./userConfig";
import {
	isValidSnowflake,
	requireAuth,
	sendNoStoreJson,
	userCanAccessChannel,
	userIsGuildMember,
} from "./utils";

/** Account settings: player option defaults, plus snippets and attributes used outside servers. */
export function createAccountRouter(deps: DashboardDeps) {
	const { userPreferences, userSettings, criticalCount, botGuilds, settings } = deps;
	const router = Router();

	const accountSettings = (userId: string): AccountSettings => {
		const prefs = userPreferences.get(userId) ?? {};
		const settings: AccountSettings = {};
		for (const key of ["snippets", "attributes", ...USER_OPTION_KEYS] as const)
			if (prefs[key] !== undefined) Object.assign(settings, { [key]: prefs[key] });
		return settings;
	};

	router.get("/", requireAuth, (req: Request, res: Response) => {
		res.json({ settings: accountSettings(req.auth!.userId) });
	});

	router.patch("/", requireAuth, (req: Request, res: Response) => {
		const userId = req.auth!.userId;
		const body = req.body as Record<string, unknown>;
		if (!userPreferences.has(userId)) userPreferences.set(userId, {});
		const write = (key: keyof AccountSettings, value: unknown) =>
			storeAt(userPreferences, userId, key, value);
		const error = applyUserConfig(body, userPreferences.get(userId), write, true);
		if (error) {
			res.status(400).json(error);
			return;
		}
		res.json({ settings: accountSettings(userId) });
	});

	router.post("/validate-entries", requireAuth, (req: Request, res: Response) => {
		const result = validateUserEntries(req.body, userPreferences.get(req.auth!.userId));
		if ("error" in result) res.status(400).json(result);
		else res.json(result);
	});

	/** Servers holding settings, karma or characters of the user, even if they left it. */
	const guildsWithData = (userId: string) => {
		const ids = new Set<string>();
		for (const store of [userSettings, criticalCount])
			for (const [guildId, users] of store.entries())
				if (users?.[userId]) ids.add(guildId);
		for (const [guildId, data] of settings.entries())
			if (data?.user?.[userId]?.length) ids.add(guildId);
		return [...ids];
	};

	const guildInfo = async (guildId: string, userId: string) => {
		const guild = botGuilds.get(guildId);
		return {
			id: guildId,
			name: guild?.name ?? guildId,
			icon: guild?.icon ?? null,
			member: await userIsGuildMember(userId, guildId, botGuilds),
		};
	};

	/** Current servers first, then left ones, each by name. */
	const byMembership = (a: { member: boolean; name: string }, b: typeof a) =>
		Number(b.member) - Number(a.member) || a.name.localeCompare(b.name);

	/** Without stats when the sheets can't be fetched in time. */
	const accountCharacters = (
		guildId: string,
		userId: string
	): Promise<ApiAccountCharacter[]> =>
		listUserCharacters(guildId, userId, deps).catch(() =>
			(settings.get(guildId)?.user?.[userId] ?? []).map((char) => ({
				charName: char.charName ?? null,
				isPrivate: char.isPrivate ?? false,
				discordLink: `https://discord.com/channels/${guildId}/${char.messageId[1]}/${char.messageId[0]}`,
				stats: null,
				damage: null,
			}))
		);

	/** Everything stored for the user: account preferences, then per-server settings, critical counts and characters. */
	router.get("/data", requireAuth, async (req: Request, res: Response) => {
		const userId = req.auth!.userId;
		const guilds = await mapConcurrent(guildsWithData(userId), 2, async (id) => ({
			...(await guildInfo(id, userId)),
			settings: userSettings.get(id, userId),
			criticalCount: criticalCount.get(id, userId),
			characters: await accountCharacters(id, userId),
		}));
		guilds.sort(byMembership);
		res.setHeader(
			"Content-Disposition",
			`attachment; filename="dicelette-${userId}.json"`
		);
		res.json({
			userId,
			account: userPreferences.get(userId) ?? {},
			guilds,
		} satisfies ApiAccountData);
	});

	/** The user's sheets on a server, private ones included, even after leaving it. */
	router.get("/characters/:guildId", requireAuth, async (req: Request, res: Response) => {
		const userId = req.auth!.userId;
		const guildId = req.params.guildId as string;
		if (!isValidSnowflake(guildId) || !botGuilds.has(guildId) || !settings.has(guildId)) {
			res.status(404).json({ error: "Guild not found" });
			return;
		}
		const member = await userIsGuildMember(userId, guildId, botGuilds);
		try {
			const list = await listUserCharacters(guildId, userId, deps);
			const result = await Promise.all(
				list.map(async (char) => ({
					...char,
					canLink:
						member &&
						(await userCanAccessChannel(userId, guildId, char.channelId, botGuilds)),
				}))
			);
			sendNoStoreJson(res, result);
		} catch {
			res.status(504).json({ error: "Request timed out" });
		}
	});

	/** Servers where the user has attributes or characters, for the playground import. */
	router.get("/import-sources", requireAuth, async (req: Request, res: Response) => {
		const userId = req.auth!.userId;
		const guilds: ApiImportSources["guilds"] = [];
		for (const id of guildsWithData(userId)) {
			if (!botGuilds.has(id)) continue;
			const attributes = userSettings.get(id, userId)?.attributes;
			const characters = settings.get(id)?.user?.[userId]?.length ?? 0;
			const hasAttributes = !!attributes && Object.keys(attributes).length > 0;
			if (!hasAttributes && !characters) continue;
			guilds.push({
				...(await guildInfo(id, userId)),
				attributes: hasAttributes ? attributes : undefined,
				characters,
			});
		}
		guilds.sort(byMembership);
		const attributes = userPreferences.get(userId)?.attributes;
		res.json({
			attributes: attributes && Object.keys(attributes).length ? attributes : undefined,
			guilds,
		} satisfies ApiImportSources);
	});

	router.delete("/data", requireAuth, (req: Request, res: Response) => {
		const userId = req.auth!.userId;
		userPreferences.delete(userId);
		for (const store of [userSettings, criticalCount])
			for (const [guildId, users] of store.entries())
				if (users?.[userId]) store.delete(guildId, userId);
		res.json({ ok: true });
	});

	return router;
}
