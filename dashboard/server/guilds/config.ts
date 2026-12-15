import type { GuildData } from "@dicelette/types";
import type { Request, Response } from "express";
import { Router } from "express";
import type { z } from "zod";
import { GUILD_CONFIG_FIELDS, type GuildConfigKey, issueMessage } from "../schemas";
import { type DashboardDeps, permCache } from "../types";
import { makeRequireAdmin, requireAuth } from "../utils";

export function createConfigRouter(deps: DashboardDeps) {
	const { settings, botGuilds } = deps;
	const router = Router({ mergeParams: true });
	const requireAdmin = makeRequireAdmin(botGuilds, settings);

	// GET /:guildId/config
	router.get("/", requireAuth, requireAdmin, async (req: Request, res: Response) => {
		const guildId = req.params.guildId as string;

		const config = settings.get(guildId);
		if (!config) {
			res.status(404).json({ error: "Guild not configured or bot not present" });
			return;
		}

		const { user: _user, ...safeConfig } = config;
		res.json(safeConfig);
	});

	// PATCH /:guildId/config
	router.patch("/", requireAuth, requireAdmin, async (req: Request, res: Response) => {
		const guildId = req.params.guildId as string;

		const current = settings.get(guildId);
		if (!current) {
			res.status(404).json({ error: "Guild not found" });
			return;
		}

		const updates = req.body as Record<string, unknown>;
		if (typeof updates !== "object" || updates === null || Array.isArray(updates)) {
			res.status(400).json({ error: "Invalid body" });
			return;
		}
		const merged: GuildData = { ...current };

		for (const [key, schema] of Object.entries(GUILD_CONFIG_FIELDS) as [
			GuildConfigKey,
			z.ZodType,
		][]) {
			if (!(key in updates)) continue;
			const value = updates[key];
			if (isEmpty(value)) {
				delete merged[key];
				continue;
			}
			// Empty template strings are meaningful (no separator, no final line).
			const parsed = schema.safeParse(
				key === "createLinkTemplate" ? value : withoutEmptyStrings(value)
			);
			if (!parsed.success) {
				res.status(400).json({ error: issueMessage(parsed.error, key) });
				return;
			}
			if (parsed.data === undefined) delete merged[key];
			else (merged as Record<GuildConfigKey, unknown>)[key] = parsed.data;
		}

		// Only strict Administrators can modify dashboardAccess
		if ("dashboardAccess" in updates) {
			const guild = botGuilds.get(guildId);
			if (guild) {
				const member = await guild.fetchMember(req.auth!.userId);
				const Administrator = BigInt(0x8);
				if (!member?.hasPermission(Administrator)) {
					res
						.status(403)
						.json({ error: "Only Administrators can modify dashboard access roles" });
					return;
				}
			}
		}

		settings.set(guildId, merged);
		if ("lang" in updates) deps.clearGuildLocale?.(guildId);

		// When dashboardAccess changes, invalidate permission cache for this guild
		// so access checks immediately reflect the new role list
		if ("dashboardAccess" in updates) {
			permCache.deleteGuild(guildId);
		}

		res.json({ ok: true });
	});

	return router;
}

function isEmpty(value: unknown) {
	return (
		value === undefined ||
		value === null ||
		value === "" ||
		(Array.isArray(value) && value.length === 0)
	);
}

/** Drops the `""` fields of a settings object, sent by cleared selects. */
function withoutEmptyStrings(value: unknown) {
	if (typeof value !== "object" || value === null || Array.isArray(value)) return value;
	return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== ""));
}
