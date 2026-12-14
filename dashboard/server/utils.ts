import { createHash } from "node:crypto";
import { findln } from "@dicelette/localization";
import type { Settings } from "@dicelette/types";
import { PermissionFlagsBits } from "discord-api-types/v10";
import type { Request, Response } from "express";
import {
	type BotChannels,
	type DashboardDeps,
	DISCORD_API,
	type DiscordGuild,
	type EmbedField,
	PERM_CACHE_TTL,
	permCache,
	type RawEmbed,
	SNOWFLAKE_RE,
	STATS_TITLES,
	USER_EMBED_MARKERS,
} from "./types";

/** Concurrency cap for outgoing Discord API fan-out, so member/character lookups don't saturate the bot's shared client. */
export const DISCORD_FETCH_CONCURRENCY = 10;

const {
	Administrator: ADMINISTRATOR,
	ManageGuild: MANAGE_GUILD,
	ManageRoles: MANAGE_ROLES,
} = PermissionFlagsBits;
/** Grants dashboard access when no `dashboardAccess` role is configured, like the former `/config` command. */
const DEFAULT_ACCESS = MANAGE_GUILD | MANAGE_ROLES;
const USER_EMBED_KEYS = ["embed.user", "embed.add", "embed.old"] as const;
const STATS_EMBED_KEYS = ["common.statistic", "common.statistics"] as const;
const DAMAGE_EMBED_KEYS = ["embed.dice", "legacy.dice", "common.macro"] as const;
const USER_EMBED_MARKERS_LOWER = USER_EMBED_MARKERS.map((m) => m.toLowerCase());
const STATS_TITLES_LOWER = STATS_TITLES.map((s) => s.toLowerCase());

type EmbedKind = "user" | "stats" | "damage";
type EmbedTitleMeta = { title: string; titleKey: string };
type EmbedClassifier = { kind: EmbedKind; match: (meta: EmbedTitleMeta) => boolean };

function getEmbedTitleMeta(embed: RawEmbed): EmbedTitleMeta {
	const rawTitle = embed.title ?? "";
	return {
		title: rawTitle.toLowerCase(),
		titleKey: String(findln(rawTitle)).toLowerCase(),
	};
}

const EMBED_CLASSIFIERS: ReadonlyArray<EmbedClassifier> = [
	{
		kind: "user",
		match: ({ title, titleKey }) =>
			USER_EMBED_MARKERS_LOWER.some((marker) => title.includes(marker)) ||
			USER_EMBED_KEYS.includes(titleKey as (typeof USER_EMBED_KEYS)[number]),
	},
	{
		kind: "stats",
		match: ({ title, titleKey }) =>
			STATS_TITLES_LOWER.includes(title) ||
			STATS_EMBED_KEYS.includes(titleKey as (typeof STATS_EMBED_KEYS)[number]),
	},
	{
		kind: "damage",
		match: ({ title, titleKey }) =>
			title === "macro" ||
			title === "dice" ||
			DAMAGE_EMBED_KEYS.includes(titleKey as (typeof DAMAGE_EMBED_KEYS)[number]),
	},
];

function getCached(key: string): boolean | null {
	const cached = permCache.get(key);
	if (cached && Date.now() < cached.expiresAt) return cached.result;
	return null;
}

function setCached(key: string, result: boolean): boolean {
	permCache.set(key, { result, expiresAt: Date.now() + PERM_CACHE_TTL });
	return result;
}

/** Detects a Discord CDN URL missing its mandatory params (ex/is/hm, required since 2023). */
export function isStaleDiscordCdnUrl(url: string | null): boolean {
	if (!url) return false;
	return /(cdn|media)\.discordapp\.(net|com)/i.test(url) && !url.includes("?");
}

/** Wraps a promise with a hard timeout; rejects with an Error if not resolved in time. */
export async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
	let timer: ReturnType<typeof setTimeout>;
	const timeout = new Promise<never>((_, reject) => {
		timer = setTimeout(() => reject(new Error(`Timed out after ${ms}ms`)), ms);
	});
	try {
		return await Promise.race([promise, timeout]);
	} finally {
		clearTimeout(timer!);
	}
}

export function isValidSnowflake(id: string): boolean {
	return SNOWFLAKE_RE.test(id);
}

export function validateEntries(
	entries: Record<string, unknown>,
	validateFn: (
		name: string,
		value: unknown
	) => { ok: true; value: string | number } | { ok: false; error: string }
): { valid: Record<string, string | number>; errors: Record<string, string> } {
	const valid: Record<string, string | number> = {};
	const errors: Record<string, string> = {};
	for (const [name, value] of Object.entries(entries)) {
		const result = validateFn(name, value);
		if ("value" in result) {
			valid[name] = result.value;
		} else {
			errors[name] = result.error;
		}
	}
	return { valid, errors };
}

/** All values of a cookie: the same name can be sent twice (host-only + `Domain=` cookie). */
export function parseCookieValues(header: string | undefined, name: string): string[] {
	if (!header) return [];
	const values: string[] = [];
	for (const part of header.split(";")) {
		const trimmed = part.trim();
		const eqIdx = trimmed.indexOf("=");
		if (eqIdx !== -1 && trimmed.slice(0, eqIdx).trim() === name)
			values.push(trimmed.slice(eqIdx + 1));
	}
	return values;
}

export function parseCookieHeader(
	header: string | undefined,
	name: string
): string | undefined {
	return parseCookieValues(header, name)[0];
}

export function getPlaygroundUrl() {
	return process.env.PLAYGROUND_URL ?? "https://playground.dicelette.app";
}

export function requireAuth(req: Request, res: Response, next: () => void) {
	if (!req.auth?.userId) {
		res.status(401).json({ error: "Not authenticated" });
		return;
	}
	next();
}

/** Checks the user has manage-guild/admin rights (bot cache) or a role listed in `dashboardAccess`. */
export function makeRequireAdmin(
	botGuilds: DashboardDeps["botGuilds"],
	settings: Settings
) {
	return async (req: Request, res: Response, next: () => void) => {
		const guildId = req.params.guildId as string;
		const userId = req.auth!.userId;
		const canManage = await userCanManageGuild(userId, guildId, botGuilds, settings);
		if (!canManage) {
			res.status(403).json({ error: "Insufficient permissions" });
			return;
		}
		next();
	};
}

/** Checks if a user can manage a guild via the bot's cache: only `dashboardAccess` roles (or admin) qualify when
 * that setting is configured. Cached 5 min to avoid spamming `guild.fetchMember()`.
 * When `oauthGuild` is given, its permissions settle the answer without a member fetch unless roles are needed. */
export async function userCanManageGuild(
	userId: string,
	guildId: string,
	botGuilds: DashboardDeps["botGuilds"],
	settings?: Settings,
	oauthGuild?: Pick<DiscordGuild, "owner" | "permissions">
): Promise<boolean> {
	const cacheKey = `${userId}:${guildId}`;
	const hit = getCached(cacheKey);
	if (hit !== null) return hit;

	const guild = botGuilds.get(guildId);
	if (!guild) return setCached(cacheKey, false);

	if (oauthGuild) {
		const perms = BigInt(oauthGuild.permissions);
		if (oauthGuild.owner || (perms & ADMINISTRATOR) !== BigInt(0))
			return setCached(cacheKey, true);
		const dashboardAccess = settings?.get(guildId, "dashboardAccess") as
			| string[]
			| undefined;
		if (!dashboardAccess?.length)
			return setCached(cacheKey, (perms & DEFAULT_ACCESS) !== BigInt(0));
	}

	try {
		const member = await guild.fetchMember(userId);
		if (!member) return setCached(cacheKey, false);

		// Administrator always has access regardless of dashboardAccess
		if (member.hasPermission(ADMINISTRATOR)) return setCached(cacheKey, true);

		const dashboardAccess = settings?.get(guildId, "dashboardAccess") as
			| string[]
			| undefined;

		let result: boolean;
		if (dashboardAccess && dashboardAccess.length > 0) {
			result = member.roleIds.some((roleId) => dashboardAccess.includes(roleId));
		} else {
			result = member.hasPermission(MANAGE_GUILD) || member.hasPermission(MANAGE_ROLES);
		}

		return setCached(cacheKey, result);
	} catch {
		return false;
	}
}

/** Checks if a user can refresh a guild's character sheets: requires Administrator, Manage Guild, or Manage Roles. */
export async function userCanRefreshServerCharacters(
	userId: string,
	guildId: string,
	botGuilds: DashboardDeps["botGuilds"]
): Promise<boolean> {
	const cacheKey = `refresh:${userId}:${guildId}`;
	const hit = getCached(cacheKey);
	if (hit !== null) return hit;

	const guild = botGuilds.get(guildId);
	if (!guild) return setCached(cacheKey, false);

	try {
		const member = await guild.fetchMember(userId);
		if (!member) return setCached(cacheKey, false);
		const result =
			member.hasPermission(ADMINISTRATOR) ||
			member.hasPermission(MANAGE_GUILD) ||
			member.hasPermission(MANAGE_ROLES);
		return setCached(cacheKey, result);
	} catch {
		return false;
	}
}

export async function userIsGuildMember(
	userId: string,
	guildId: string,
	botGuilds: DashboardDeps["botGuilds"]
): Promise<boolean> {
	const cacheKey = `member:${userId}:${guildId}`;
	const hit = getCached(cacheKey);
	if (hit !== null) return hit;

	const guild = botGuilds.get(guildId);
	if (!guild) return setCached(cacheKey, false);

	try {
		const member = await guild.fetchMember(userId);
		return setCached(cacheKey, member !== null);
	} catch {
		return setCached(cacheKey, false);
	}
}

/** Middleware factory allowing any server member. */
export function makeRequireGuildMember(botGuilds: DashboardDeps["botGuilds"]) {
	return async (req: Request, res: Response, next: () => void) => {
		const guildId = req.params.guildId as string;
		const userId = req.auth!.userId;
		const isMember = await userIsGuildMember(userId, guildId, botGuilds);
		if (!isMember) {
			res.status(403).json({ error: "Not a member of this server" });
			return;
		}
		next();
	};
}

export async function userCanAccessChannel(
	userId: string,
	guildId: string,
	channelId: string,
	botGuilds: DashboardDeps["botGuilds"]
): Promise<boolean> {
	const cacheKey = `channel:${userId}:${guildId}:${channelId}`;
	const hit = getCached(cacheKey);
	if (hit !== null) return hit;

	const guild = botGuilds.get(guildId);
	if (!guild) return setCached(cacheKey, false);

	try {
		const result = await guild.memberCanAccessChannel(userId, channelId);
		return setCached(cacheKey, result);
	} catch {
		return false;
	}
}

/** Checks if a user can manage a guild via OAuth (used to invite the bot to a new guild). */
export async function userCanManageGuildViaOAuth(
	userId: string,
	guildId: string,
	accessToken: string
): Promise<boolean> {
	const cacheKey = `oauth:${userId}:${guildId}`;
	const hit = getCached(cacheKey);
	if (hit !== null) return hit;

	try {
		const res = await fetch(`${DISCORD_API}/users/@me/guilds`, {
			headers: { Authorization: `Bearer ${accessToken}` },
		});
		if (!res.ok) return setCached(cacheKey, false);
		const guilds = (await res.json()) as Array<{
			id: string;
			owner: boolean;
			permissions: string;
		}>;
		const guild = guilds.find((g) => g.id === guildId);
		if (!guild) return setCached(cacheKey, false);
		const perms = BigInt(guild.permissions);
		const result =
			guild.owner || (perms & (DEFAULT_ACCESS | ADMINISTRATOR)) !== BigInt(0);
		return setCached(cacheKey, result);
	} catch {
		return false;
	}
}

export function classifyEmbed(embed: RawEmbed): "user" | "stats" | "damage" | null {
	const meta = getEmbedTitleMeta(embed);
	for (const classifier of EMBED_CLASSIFIERS) {
		if (classifier.match(meta)) return classifier.kind;
	}
	return null;
}

export async function fetchCharacterEmbeds(
	channelId: string,
	messageId: string,
	botChannels: BotChannels,
	forceRefresh = false
): Promise<{
	avatar: string | null;
	stats: EmbedField[] | null;
	damage: EmbedField[] | null;
}> {
	const msg = await botChannels.fetchMessage(channelId, messageId, {
		force: forceRefresh,
	});
	if (!msg) return { avatar: null, stats: null, damage: null };
	let avatar: string | null = null;
	let stats: EmbedField[] | null = null;
	let damage: EmbedField[] | null = null;
	for (const embed of msg.embeds) {
		const kind = classifyEmbed(embed);
		if (kind === "user" && embed.thumbnail?.url) avatar = embed.thumbnail.url;
		if (kind === "stats" && embed.fields?.length) stats = embed.fields as EmbedField[];
		if (kind === "damage" && embed.fields?.length) damage = embed.fields as EmbedField[];
	}
	return { avatar, stats, damage };
}

export function clientId() {
	return process.env.DISCORD_CLIENT_ID ?? process.env.CLIENT_ID;
}

export function clientSecret() {
	return process.env.DISCORD_CLIENT_SECRET ?? process.env.CLIENT_SECRET;
}

export function redirectUri() {
	return process.env.DISCORD_REDIRECT_URI ?? "http://localhost:3001/api/auth/callback";
}

export async function discordFetch(path: string, accessToken: string) {
	const res = await fetch(`${DISCORD_API}${path}`, {
		headers: { Authorization: `Bearer ${accessToken}` },
	});
	if (!res.ok) throw new Error(`Discord API error: ${res.status}`);
	return res.json();
}

export function getfrontEndUrl() {
	return process.env.FRONTEND_URL ?? "http://localhost:5173";
}

/** Memoizes ETag computation by payload reference, skipping the JSON.stringify + SHA1 roundtrip when a route
 * returns the same object across requests (e.g. a cached bootstrap payload). */
const etagMemo = new WeakMap<object, string>();

export function computeWeakEtag(payload: unknown): string {
	if (payload !== null && typeof payload === "object") {
		const cached = etagMemo.get(payload as object);
		if (cached) return cached;
		const hash = createHash("sha1").update(JSON.stringify(payload)).digest("base64url");
		const tag = `W/"${hash}"`;
		etagMemo.set(payload as object, tag);
		return tag;
	}
	const hash = createHash("sha1").update(JSON.stringify(payload)).digest("base64url");
	return `W/"${hash}"`;
}

export function sendEtaggedJson(req: Request, res: Response, payload: unknown): void {
	const etag = computeWeakEtag(payload);
	res.setHeader("ETag", etag);

	const ifNoneMatch = req.get("If-None-Match");
	if (ifNoneMatch) {
		const tags = ifNoneMatch
			.split(",")
			.map((value) => value.trim())
			.filter(Boolean);
		if (tags.includes("*") || tags.includes(etag)) {
			res.status(304).end();
			return;
		}
	}

	res.json(payload);
}

/** Sends JSON explicitly marked non-cacheable, for responses that must never be served stale. */
export function sendNoStoreJson(res: Response, payload: unknown): void {
	res.setHeader("Cache-Control", "no-store");
	res.json(payload);
}
