import { randomBytes } from "node:crypto";
import { storeAt } from "@dicelette/types";
import { mapConcurrent } from "@dicelette/utils";
import type { Request, Response } from "express";
import { Router } from "express";
import jwt from "jsonwebtoken";
import type { JwtPayload } from "./express";
import { refreshRateLimit } from "./rateLimit";
import { cleanRollDisplay, cleanSortOrder, cleanSortPool } from "./rollDisplay";
import { favoritesSchema, issueMessage } from "./schemas";
import {
	type DashboardDeps,
	type DiscordGuild,
	type DiscordUser,
	OAUTH_SCOPES,
	userGuildCache,
} from "./types";
import {
	clientId,
	clientSecret,
	DISCORD_FETCH_CONCURRENCY,
	discordFetch,
	getfrontEndUrl,
	getPlaygroundUrl,
	parseCookieHeader,
	redirectUri,
	requireAuth,
	userCanManageGuild,
} from "./utils";

export const AUTH_COOKIE = "auth_token";

const OAUTH_STATE_COOKIE = "oauth_state";
const OAUTH_RETURN_COOKIE = "oauth_return";
const COOKIE_MAX_AGE = 7 * 24 * 60 * 60 * 1000;
// Shares the session with the playground subdomain (e.g. `.dicelette.app`).
const COOKIE_DOMAIN = process.env.COOKIE_DOMAIN || undefined;

function setAuthCookie(
	res: Response,
	payload: JwtPayload,
	secret: string,
	secure: boolean
): void {
	const token = jwt.sign(payload, secret, { expiresIn: "7d" });
	// Drops the host-only cookie set before COOKIE_DOMAIN, it would shadow the new one.
	if (COOKIE_DOMAIN) res.clearCookie(AUTH_COOKIE);
	res.cookie(AUTH_COOKIE, token, {
		httpOnly: true,
		sameSite: "lax",
		secure,
		maxAge: COOKIE_MAX_AGE,
		domain: COOKIE_DOMAIN,
	});
}

export function createAuthRouter(
	botGuilds: DashboardDeps["botGuilds"],
	guildEvents: import("node:events").EventEmitter,
	settings: DashboardDeps["settings"],
	userPreferences: DashboardDeps["userPreferences"],
	jwtSecret: string,
	cookieSecure: boolean
) {
	const router = Router();

	router.get("/discord", (req: Request, res: Response) => {
		const state = randomBytes(16).toString("hex");
		const oauthCookie = {
			httpOnly: true,
			sameSite: "lax",
			secure: cookieSecure,
			maxAge: 10 * 60 * 1000,
		} as const;
		res.cookie(OAUTH_STATE_COOKIE, state, oauthCookie);
		if (req.query.redirect === "playground")
			res.cookie(OAUTH_RETURN_COOKIE, "playground", oauthCookie);
		else res.clearCookie(OAUTH_RETURN_COOKIE);
		const params = new URLSearchParams({
			client_id: clientId()!,
			redirect_uri: redirectUri(),
			response_type: "code",
			scope: OAUTH_SCOPES,
			state,
		});
		res.redirect(`https://discord.com/oauth2/authorize?${params}`);
	});

	router.get("/callback", async (req: Request, res: Response) => {
		const { code, state, error: oauthError } = req.query;

		const storedState = parseCookieHeader(req.headers.cookie, OAUTH_STATE_COOKIE);
		if (!state || typeof state !== "string" || state !== storedState) {
			res.status(400).json({ error: "Invalid OAuth state" });
			return;
		}
		// Consume the state cookie immediately so it can't be replayed
		res.clearCookie(OAUTH_STATE_COOKIE);
		const returnUrl =
			parseCookieHeader(req.headers.cookie, OAUTH_RETURN_COOKIE) === "playground"
				? getPlaygroundUrl()
				: getfrontEndUrl();
		res.clearCookie(OAUTH_RETURN_COOKIE);

		if (oauthError) {
			res.redirect(
				`${getfrontEndUrl()}/login/error?reason=${encodeURIComponent(String(oauthError))}`
			);
			return;
		}

		if (!code || typeof code !== "string") {
			res.redirect(`${getfrontEndUrl()}/login/error?reason=missing_code`);
			return;
		}

		try {
			const tokenRes = await fetch("https://discord.com/api/oauth2/token", {
				method: "POST",
				headers: { "Content-Type": "application/x-www-form-urlencoded" },
				body: new URLSearchParams({
					client_id: clientId()!,
					client_secret: clientSecret()!,
					grant_type: "authorization_code",
					code,
					redirect_uri: redirectUri(),
				}),
			});

			if (!tokenRes.ok) {
				await tokenRes.text();
				console.error("[auth] Token exchange failed: HTTP", tokenRes.status);
				res.status(500).json({ error: "Token exchange failed" });
				return;
			}

			const tokens = (await tokenRes.json()) as {
				access_token: string;
				refresh_token: string;
			};

			const user = (await discordFetch("/users/@me", tokens.access_token)) as DiscordUser;

			setAuthCookie(
				res,
				{
					userId: user.id,
					user,
					accessToken: tokens.access_token,
					refreshToken: tokens.refresh_token,
				},
				jwtSecret,
				cookieSecure
			);

			res.redirect(returnUrl);
		} catch (err) {
			console.error(
				"[auth] OAuth callback error:",
				err instanceof Error ? err.message : String(err)
			);
			res.status(500).json({ error: "Authentication failed" });
		}
	});

	router.get("/me", (req: Request, res: Response) => {
		if (!req.auth?.user) {
			res.status(401).json({ error: "Not authenticated" });
			return;
		}
		res.json(req.auth.user);
	});

	router.post("/logout", (req: Request, res: Response) => {
		if (req.auth?.userId) userGuildCache.delete(req.auth.userId);
		res.clearCookie(AUTH_COOKIE, { domain: COOKIE_DOMAIN });
		if (COOKIE_DOMAIN) res.clearCookie(AUTH_COOKIE);
		res.json({ ok: true });
	});

	router.post("/guilds/refresh", refreshRateLimit, (req: Request, res: Response) => {
		if (!req.auth?.accessToken) {
			res.status(401).json({ error: "Not authenticated" });
			return;
		}
		// Only clears this user's own guild cache — bot guild presence comes from client.guilds.cache (kept
		// current via guildCreate/guildDelete events), so no global state is affected by one user's refresh.
		if (req.auth.userId) userGuildCache.delete(req.auth.userId);
		res.json({ ok: true });
	});

	router.get("/guilds", async (req: Request, res: Response) => {
		if (!req.auth?.accessToken) {
			res.status(401).json({ error: "Not authenticated" });
			return;
		}

		try {
			const userId = req.auth.userId;
			const userGuilds: DiscordGuild[] =
				userGuildCache.get(userId) ??
				(await (async () => {
					const guilds = (await discordFetch(
						"/users/@me/guilds",
						req.auth!.accessToken
					)) as DiscordGuild[];
					userGuildCache.set(userId, guilds);
					return guilds;
				})());

			const ManageGuild = BigInt(0x20);

			// Guilds with the bot present are always shown (users can access their personal config); guilds
			// without it are shown only if the user has ManageGuild (to offer the "add bot" flow).
			const candidates = userGuilds
				.map((g) => ({
					g,
					botPresent: botGuilds.has(g.id),
					oauthAdmin: g.owner || (BigInt(g.permissions) & ManageGuild) === ManageGuild,
				}))
				.filter(({ botPresent, oauthAdmin }) => botPresent || oauthAdmin);

			// Concurrent, not sequential: each bot-present guild needs a userCanManageGuild() check, which can
			// fall back to a live Discord fetch on a cache miss — awaiting these one at a time made load time scale with guild count.
			const filteredGuilds = await mapConcurrent(
				candidates,
				DISCORD_FETCH_CONCURRENCY,
				async ({ g, botPresent, oauthAdmin }) => {
					const isAdmin = botPresent
						? await userCanManageGuild(userId, g.id, botGuilds, settings, g)
						: oauthAdmin;
					return { ...g, botPresent, isAdmin };
				}
			);

			res.json(filteredGuilds);
		} catch (err) {
			console.error(
				"[auth] Guilds fetch error:",
				err instanceof Error ? err.message : String(err)
			);
			res.status(500).json({ error: "Failed to fetch guilds" });
		}
	});

	router.get("/favorites", requireAuth, (req: Request, res: Response) => {
		const userId = req.auth!.userId;
		const prefs = userPreferences.get(userId);
		res.json({ favoris: prefs?.favoris ?? [] });
	});

	router.patch("/favorites", requireAuth, (req: Request, res: Response) => {
		const userId = req.auth!.userId;
		const parsed = favoritesSchema.safeParse(req.body);
		if (!parsed.success) {
			res.status(400).json({ error: issueMessage(parsed.error) });
			return;
		}
		userPreferences.set(userId, parsed.data.favoris, "favoris");
		res.json({ ok: true });
	});

	/** Roll display and sort order used outside servers with the bot (account install, DMs). */
	router.get("/display", requireAuth, (req: Request, res: Response) => {
		const prefs = userPreferences.get(req.auth!.userId);
		res.json({
			rollDisplay: prefs?.rollDisplay ?? {},
			sortOrder: prefs?.sortOrder,
			sortPool: prefs?.sortPool,
		});
	});

	router.put("/display", requireAuth, (req: Request, res: Response) => {
		const userId = req.auth!.userId;
		const body = req.body as {
			rollDisplay?: unknown;
			sortOrder?: unknown;
			sortPool?: unknown;
		};
		const rollDisplay = cleanRollDisplay(body.rollDisplay);
		const sortOrder = cleanSortOrder(body.sortOrder);
		const sortPool = cleanSortPool(body.sortPool);
		if (rollDisplay === false || sortOrder === false || sortPool === false) {
			res.status(400).json({ error: "Invalid display" });
			return;
		}
		if (!userPreferences.has(userId)) userPreferences.set(userId, {});
		storeAt(userPreferences, userId, "rollDisplay", rollDisplay);
		storeAt(userPreferences, userId, "sortOrder", sortOrder);
		storeAt(userPreferences, userId, "sortPool", sortPool);
		res.json({ rollDisplay: rollDisplay ?? {}, sortOrder, sortPool });
	});

	router.get("/guild-events", (req: Request, res: Response) => {
		if (!req.auth?.userId) {
			res.status(401).end();
			return;
		}

		res.setHeader("Content-Type", "text/event-stream");
		res.setHeader("Cache-Control", "no-cache");
		res.setHeader("Connection", "keep-alive");
		res.flushHeaders();

		const onGuildCreate = (guildId: string) => {
			res.write(`data: ${JSON.stringify({ guildId })}\n\n`);
		};
		guildEvents.on("guildCreate", onGuildCreate);

		const timeout = setTimeout(
			() => {
				guildEvents.off("guildCreate", onGuildCreate);
				res.end();
			},
			5 * 60 * 1000
		);

		req.on("close", () => {
			clearTimeout(timeout);
			guildEvents.off("guildCreate", onGuildCreate);
		});
	});

	return router;
}
