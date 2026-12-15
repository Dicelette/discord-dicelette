import { storeAt, type TemplateResult } from "@dicelette/types";
import type { Request, Response } from "express";
import { Router } from "express";
import { issueMessage, templateResultSchema } from "../schemas";
import type { DashboardDeps } from "../types";
import { applyUserConfig, validateUserEntries } from "../userConfig";
import { requireAuth, userCanManageGuild } from "../utils";

export function createUserRouter(deps: DashboardDeps) {
	const { userSettings, botGuilds, settings } = deps;
	const router = Router({ mergeParams: true });

	// POST /:guildId/validate-entries — validate snippets or attributes (without admin rights)
	router.post("/validate-entries", requireAuth, (req: Request, res: Response) => {
		const stored = userSettings.get(req.params.guildId as string, req.auth!.userId);
		const result = validateUserEntries(req.body, stored);
		if ("error" in result) res.status(400).json(result);
		else res.json(result);
	});

	// GET /:guildId/user-config — user's personal settings (without admin rights)
	router.get("/user-config", requireAuth, async (req: Request, res: Response) => {
		const guildId = req.params.guildId as string;
		const userId = req.auth!.userId;

		const isAdmin = await userCanManageGuild(userId, guildId, botGuilds, settings);
		const userConfig = userSettings.get(guildId, userId) ?? null;

		// Check if user has strict Administrator permission (for dashboardAccess editing)
		let isStrictAdmin = false;
		const guild = botGuilds.get(guildId);
		if (guild) {
			try {
				const member = await guild.fetchMember(userId);
				if (member) {
					const Administrator = BigInt(0x8);
					isStrictAdmin = member.hasPermission(Administrator);
				}
			} catch {
				// Fetch failed — keep false
			}
		}

		res.json({ isAdmin, isStrictAdmin, userConfig });
	});

	// PATCH /:guildId/user-config — updates personal settings (without admin rights)
	router.patch("/user-config", requireAuth, (req: Request, res: Response) => {
		const guildId = req.params.guildId as string;
		const userId = req.auth!.userId;

		const body = req.body as Record<string, unknown>;
		let template: TemplateResult | null = null;
		if (body.createLinkTemplate !== undefined) {
			const parsed = templateResultSchema.nullable().safeParse(body.createLinkTemplate);
			if (!parsed.success) {
				res.status(400).json({ error: issueMessage(parsed.error, "createLinkTemplate") });
				return;
			}
			template = parsed.data;
		}
		const error = applyUserConfig(body, userSettings.get(guildId, userId), (key, value) =>
			storeAt(userSettings, guildId, `${userId}.${key}`, value)
		);
		if (error) {
			res.status(400).json(error);
			return;
		}
		if (body.createLinkTemplate !== undefined)
			userSettings.set(guildId, template, `${userId}.createLinkTemplate`);

		res.json({ ok: true });
	});

	return router;
}
