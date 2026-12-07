import type { GuildData, RollDisplay, StripOOC, VerdictLabel } from "@dicelette/types";
import { isRegexSafe } from "@dicelette/utils";
import type { Request, Response } from "express";
import { Router } from "express";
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

		const allowedKeys: Array<keyof GuildData> = [
			"lang",
			"logs",
			"rollChannel",
			"disableThread",
			"keepInput",
			"hiddenRoll",
			"managerId",
			"deleteAfter",
			"timestamp",
			"privateChannel",
			"autoRole",
			"context",
			"linkToLogs",
			"allowSelfRegister",
			"pity",
			"disableCompare",
			"sortOrder",
			"stripOOC",
			"createLinkTemplate",
			"dashboardAccess",
			"customFormula",
			"rollDisplay",
		];

		const updates = req.body as Record<string, unknown>;

		// Only strict Administrators can modify dashboardAccess
		if ("dashboardAccess" in updates) {
			// Validate format: must be an array of strings (role IDs)
			if (
				updates.dashboardAccess != null &&
				(!Array.isArray(updates.dashboardAccess) ||
					!updates.dashboardAccess.every((id: unknown) => typeof id === "string"))
			) {
				res
					.status(400)
					.json({ error: "dashboardAccess must be an array of role ID strings" });
				return;
			}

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

		if ("stripOOC" in updates) {
			const stripOOC = updates.stripOOC as Partial<StripOOC> | null | undefined;
			if (stripOOC?.regex && !isRegexSafe(stripOOC.regex, "i")) {
				res.status(400).json({
					error:
						"stripOOC.regex is too complex and could freeze the bot (catastrophic backtracking)",
				});
				return;
			}
		}

		if ("rollDisplay" in updates) {
			const rollDisplay = cleanRollDisplay(updates.rollDisplay);
			if (rollDisplay === false) {
				res.status(400).json({ error: "Invalid rollDisplay" });
				return;
			}
			updates.rollDisplay = rollDisplay;
		}

		const merged: GuildData = { ...current };

		for (const key of allowedKeys) {
			if (!(key in updates)) continue;
			const value = updates[key];
			if (
				value === undefined ||
				value === null ||
				(Array.isArray(value) && value.length === 0) ||
				value === ""
			) {
				delete merged[key];
			} else {
				(merged as Record<keyof GuildData, unknown>)[key] = withoutEmptyStrings(value);
			}
		}

		settings.set(guildId, merged);

		// When dashboardAccess changes, invalidate permission cache for this guild
		// so access checks immediately reflect the new role list
		if ("dashboardAccess" in updates) {
			permCache.deleteGuild(guildId);
		}

		res.json({ ok: true });
	});

	return router;
}

const VERDICT_LABELS: VerdictLabel[] = [
	"success",
	"failure",
	"criticalSuccess",
	"criticalFailure",
];
const MAX_LABEL = 64;
const MAX_TEMPLATE = 600;
/** The header must name the author, so comment edits and critical counts can find them. */
const AUTHOR_PLACEHOLDER = /\{\{\s*(?:name|player|character)\s*\}\}/;
const ROLL_PLACEHOLDER = /\{\{\s*(?:verdict|notation|details|total)\s*\}\}/;
/** Allowed values, the default first (not stored). */
const CHOICES = {
	player: ["both", "character", "mention"],
	commentPosition: ["line", "inline"],
} satisfies Partial<Record<keyof RollDisplay, string[]>>;

/** Drops the `""` fields of a settings object, sent by cleared selects. */
function withoutEmptyStrings(value: unknown) {
	if (typeof value !== "object" || value === null || Array.isArray(value)) return value;
	return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== ""));
}

/** Keeps the known roll display fields; `false` when one is malformed, undefined when empty. */
function cleanRollDisplay(value: unknown): RollDisplay | undefined | false {
	if (value == null) return undefined;
	if (typeof value !== "object" || Array.isArray(value)) return false;
	const input = value as Record<string, unknown>;
	const clean: RollDisplay = {};
	for (const key of [
		"hideNotation",
		"hideDetails",
		"hideHeaderCompare",
		"hideReplyMention",
		"advanced",
	] as const) {
		if (input[key] === undefined) continue;
		if (typeof input[key] !== "boolean") return false;
		if (input[key]) clean[key] = true;
	}
	if (input.template !== undefined) {
		const { template } = input;
		if (typeof template !== "string" || template.length > MAX_TEMPLATE) return false;
		if (template.trim()) clean.template = template;
	}
	const { advanced, template } = clean;
	if (
		advanced &&
		!(template && AUTHOR_PLACEHOLDER.test(template) && ROLL_PLACEHOLDER.test(template))
	)
		return false;
	for (const [key, values] of Object.entries(CHOICES) as [
		keyof typeof CHOICES,
		string[],
	][]) {
		const choice = input[key];
		if (choice === undefined) continue;
		if (typeof choice !== "string" || !values.includes(choice)) return false;
		if (choice !== values[0]) (clean as Record<string, string>)[key] = choice;
	}
	if (input.labels !== undefined) {
		if (typeof input.labels !== "object" || input.labels === null) return false;
		const labels = input.labels as Record<string, unknown>;
		for (const key of VERDICT_LABELS) {
			const label = labels[key];
			if (label === undefined) continue;
			if (typeof label !== "string" || label.length > MAX_LABEL) return false;
			if (label.trim()) clean.labels = { ...clean.labels, [key]: label.trim() };
		}
	}
	return Object.keys(clean).length ? clean : undefined;
}
