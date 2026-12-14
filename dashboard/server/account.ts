import {
	type AccountSettings,
	type ApiImportSources,
	storeAt,
	USER_OPTION_KEYS,
} from "@dicelette/types";
import type { Request, Response } from "express";
import { Router } from "express";
import type { DashboardDeps } from "./types";
import { applyUserConfig, validateUserEntries } from "./userConfig";
import { requireAuth } from "./utils";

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

	/** Everything stored for the user: account preferences, then per-server settings and critical counts. */
	router.get("/data", requireAuth, (req: Request, res: Response) => {
		const userId = req.auth!.userId;
		const guilds: Record<string, Record<string, unknown>> = {};
		const add = (guildId: string, key: string, value: unknown) => {
			if (value === undefined) return;
			guilds[guildId] ??= { name: botGuilds.get(guildId)?.name };
			guilds[guildId][key] = value;
		};
		for (const [guildId, users] of userSettings.entries())
			add(guildId, "settings", users?.[userId]);
		for (const [guildId, users] of criticalCount.entries())
			add(guildId, "criticalCount", users?.[userId]);
		res.setHeader(
			"Content-Disposition",
			`attachment; filename="dicelette-${userId}.json"`
		);
		res.json({ account: userPreferences.get(userId) ?? {}, guilds, userId });
	});

	/** Servers where the user has attributes or characters, for the playground import. */
	router.get("/import-sources", requireAuth, (req: Request, res: Response) => {
		const userId = req.auth!.userId;
		const guilds: ApiImportSources["guilds"] = [];
		const guildIds = new Set([...userSettings.keys(), ...settings.keys()]);
		for (const id of guildIds) {
			const guild = botGuilds.get(id);
			if (!guild) continue;
			const attributes = userSettings.get(id, userId)?.attributes;
			const characters = settings.get(id)?.user?.[userId]?.length ?? 0;
			const hasAttributes = !!attributes && Object.keys(attributes).length > 0;
			if (!hasAttributes && !characters) continue;
			guilds.push({
				id,
				name: guild.name,
				icon: guild.icon,
				attributes: hasAttributes ? attributes : undefined,
				characters,
			});
		}
		guilds.sort((a, b) => a.name.localeCompare(b.name));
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
