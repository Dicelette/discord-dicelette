/** biome-ignore-all lint/style/useNamingConvention: Legacy compatibility */

import process from "node:process";
import dotenv from "dotenv";
import type { Translation } from "..";
import type { TemplateResult } from "./database";

dotenv.config({ path: process.env.PROD ? ".env.prod" : ".env", quiet: true });

export const LINKS = {
	buttons: {
		dashboard: "https://dashboard.dicelette.app/",
		discord: "https://discord.gg/cfduUxFaZR",
		github: "https://github.com/Dicelette/discord-dicelette/",
		kofi: "https://ko-fi.com/mara__li",
	},
	en: {
		bug: "https://github.com/Dicelette/discord-dicelette/issues/new?assignees=mara-li&labels=bug%2Ctriage%2Cenglish&projects=&template=bug_english.yml&title=%5BBug%5D%3A+",
		docs: "https://www.dicelette.app/en/",
		fr: "https://github.com/Dicelette/discord-dicelette/issues/new?assignees=mara-li&labels=enhancement%2Ctriage%2Cenglish&projects=&template=request_english.yml&title=%5BFR%5D%3A+",
	},
	fr: {
		bug: "https://github.com/Dicelette/discord-dicelette/issues/new?assignees=mara-li&labels=bug%2Ctriage%2Cfrench&projects=&template=bug_french.yml&title=%5BBug%5D%3A+",
		docs: "https://www.dicelette.app",
		fr: "https://github.com/Dicelette/discord-dicelette/issues/new?assignees=mara-li&labels=enhancement%2Ctriage%2Cfrench&projects=&template=Request_french.yml&title=%5BFR%5D%3A+",
	},
	icons: {
		discord: process.env.DISCORD_EMOJI_ID ?? "1459934829385875690",
		github: process.env.GITHUB_EMOJI_ID ?? "1459936027769700621",
		kofi: process.env.KOFI_EMOJI_ID ?? "1459935650173292853",
	},
} as const;

export const DISCORD_ERROR_CODE = [50001, 50013, 50007];
export const MATCH_API_ERROR = /DiscordAPIError\[(50001|50013|50007)\]/;

/** A Discord ID. */
export const SNOWFLAKE_PATTERN = /^\d{17,20}$/;
/** Snowflake saved by older dashboards as the self-registration "moderation channel": it meant moderation. */
export const SELF_REGISTER_LEGACY_CHANNEL = SNOWFLAKE_PATTERN;

/** Characters not written for a day are dropped from memory, re-fetched on next access. */
export const CHARACTER_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
export const CHARACTER_CACHE_MAX_SIZE = 100_000;
/** Trivial comparisons are remembered 5 minutes, long enough for the critical count to skip them. */
export const TRIVIAL_CACHE_TTL_MS = 300_000;
export const TRIVIAL_CACHE_MAX_SIZE = Math.max(
	1,
	Number.parseInt(process.env.TRIVIAL_CACHE_MAX_SIZE ?? "5000", 10) || 5000
);

/** Discord channel types that can receive bot messages: text, public thread, private thread. */
export const MESSAGE_CHANNEL_TYPES: readonly number[] = [0, 11, 12];

export const EMOJI_MATH = `<:math:${process.env.MATH_EMOJI_ID ?? "1394002540143710358"}>_ _`;

export const AND = "&";

export const IGNORE_COUNT_KEY = {
	emoji: "ⁱ",
	key: "/ignore/",
};

/** Prefix marking a reply as a comment edit rather than an ordinary reply (not configurable per-guild). */
export const COMMENT_EDIT_PREFIX = "///";

export enum LinksVariables {
	NAME = "{{name}}",
	INFO = "{{info}}",
	DICE = "{{dice}}",
	RESULTS = "{{results}}",
	LINK = "{{link}}",
	CHARACTER = "{{character}}",
	ORIGINAL_DICE = "{{original_dice}}",
}

export const DEFAULT_TEMPLATE = (ul: Translation): TemplateResult => {
	return {
		final: `[[${LinksVariables.NAME}${LinksVariables.RESULTS}]](<${LinksVariables.LINK}>)`,
		format: {
			character: `${LinksVariables.CHARACTER}`,
			dice: `${LinksVariables.DICE}`,
			info: `${LinksVariables.INFO} -`,
			name: `__${LinksVariables.NAME}__${ul("common.space")}: `,
			originalDice: `${LinksVariables.ORIGINAL_DICE}`,
		},
		joinResult: "; ",
		results: `${LinksVariables.INFO} \`${LinksVariables.DICE}\``,
	};
};
