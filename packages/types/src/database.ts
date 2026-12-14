import type { Critical, CustomCritical, FlagSymbols, SortOrder } from "@dicelette/core";
import type * as Djs from "discord.js";
import type { Count } from "..";
import type { UserOptionValues } from "./userOptions";

/** Delay before roll results are deleted when `deleteAfter` is unset (ms); `0` keeps them. */
export const DEFAULT_DELETE_AFTER = 180000;

/** Settings holding a channel ID, cleared when that channel is deleted. */
export const GUILD_CHANNEL_KEYS = [
	"logs",
	"managerId",
	"privateChannel",
	"rollChannel",
	"validationChannel",
] as const;

export interface GuildData {
	lang?: Djs.Locale;
	/** Channel ID for sheet-edit logs. */
	logs?: string;
	/** Channel where all roll results are sent. */
	rollChannel?: string;
	/** Disables thread creation for rolls (also disables the roll channel and auto-deletion). */
	disableThread?: boolean;
	/** Keeps the message of a lone roll and replies to it, instead of deleting it (Rollem-like); the mention is left out. */
	keepInput?: boolean;
	/** `true` hides gmroll results (sent by DM instead); a string sends them to that channel/thread ID instead. */
	hiddenRoll?: boolean | string;
	/** Default channel for character sheets. */
	managerId?: string;
	/** Auto-deletion delay for dice results, in ms. */
	deleteAfter?: number;
	timestamp?: boolean;
	/** Default channel for private sheets. */
	privateChannel?: string;
	/** Whether the guild's userMessageId was migrated. */
	converted?: boolean;
	/** Auto role when a user is created or edited. */
	autoRole?: {
		dice?: string;
		stats?: string;
	};
	/** Adds a context link in logs, pointing to the interaction, or the prior message when auto-deletion is enabled. */
	context?: boolean;
	/** Adds a link to the log entry in the roll result. */
	linkToLogs?: boolean;
	templateID: {
		channelId: string;
		messageId: string;
		statsName: string[];
		excludedStats: string[];
		damageName: string[];
		valid?: boolean;
	};
	user: Record<string, UserGuildData[]>;
	/** @see SelfRegisterAllowance */
	allowSelfRegister?: boolean | string;
	/** Channel for sheet validation requests; falls back to `logs`. */
	validationChannel?: string;
	stripOOC?: Partial<StripOOC>;
	/** Format used when exporting a result as text via the menu. @see LinksVariables */
	createLinkTemplate?: TemplateResult;
	pity?: number;
	/** Wraps rolls in `{}` (diceroller compare syntax); success/failure is never displayed. */
	disableCompare?: boolean;
	sortOrder?: SortOrder;
	/** Role IDs granted dashboard admin access (Administrator still works too). Dashboard-only, no effect on the bot. */
	dashboardAccess?: string[];
	/** How roll results are displayed. */
	rollDisplay?: RollDisplay;
	/** Server-wide mathjs formula for the `[expr]` roll syntax (`$` = bracket content); takes priority over the per-user formula. */
	customFormula?: string;
}

export type VerdictLabel = "success" | "failure" | "criticalSuccess" | "criticalFailure";

export interface RollDisplay {
	/** Hides the dice notation (`1d20+3`). */
	hideNotation?: boolean;
	/** Hides the rolled dice (`[4]+3`). */
	hideDetails?: boolean;
	/** Hides the comparison next to the user (`(⩾ 10)`). */
	hideHeaderCompare?: boolean;
	/** Leaves the player mention out when the bot replies to the roller (input kept, or slash command). */
	hideReplyMention?: boolean;
	/** Replaces the verdict words. */
	labels?: Partial<Record<VerdictLabel, string>>;
	/** Uses `template` instead of the simple options; the template is kept when turned off. */
	advanced?: boolean;
	/** Advanced template of the whole message, with raw values (markdown is written in the template),
	 * overriding every option but `labels`. Lines with roll placeholders (`{{verdict}}`, `{{notation}}`,
	 * `{{details}}`, `{{total}}`) repeat for each result; header placeholders: `{{name}}`, `{{character}}`,
	 * `{{player}}`, `{{compare}}`, `{{time}}`, `{{stat}}`, `{{comment}}`. */
	template?: string;
	/** Who is named in the header: character and mention (default), character only, or mention only. */
	player?: "both" | "character" | "mention";
	/** Comment on its own line under the player (default) or on the same line. */
	commentPosition?: "line" | "inline";
	/** Die flag symbols overriding the Discord defaults (`DISCORD_FLAG_DEFAULTS`); `""` hides one. */
	flagSymbols?: FlagSymbols;
}

export interface TemplateResult {
	/** Default: `{{info}} {{result}}` */
	results: string;
	/** Default: `[[{{stats}} {{results}}]](<{{link}}>)` */
	final: string;
	/** Default: `; ` */
	joinResult: string;
	format: {
		/** Format when no statistic is used. Default: `__{{stat}}__:` */
		name: string;
		/** Default: `{{info}} -` */
		info: string;
		/** Default: `{{dice}}` */
		dice: string;
		/** Default: `{{original_dice}}` */
		originalDice: string;
		/** Default: `{{character}}` */
		character: string;
	};
}

export type StripOOC = {
	regex: string;
	forwardId: string;
	threadMode: boolean;
	timer: number;
	categoryId: string[];
};

export type UserGuildData = {
	charName?: string | null;
	messageId: UserMessageId;
	damageName?: string[];
	isPrivate?: boolean;
};
/** `[messageId, channelId]` */
export type UserMessageId = [string, string];

export type PersonnageIds = { channelId: string; messageId: string };
export type UserRegistration = {
	userID: string;
	isPrivate?: boolean;
	charName?: string | null;
	damage?: string[];
	msgId: UserMessageId;
};

/** A registered user's character sheet: stats, template and dice, used to auto-fill rolls. */
export interface UserData {
	/** Falls back to the user ID if unset. */
	userName?: string | null;
	stats?: Record<string, number>;
	/** Display names for stats (non-normalized); `stats` keys stay normalized for lookups. */
	displayStats?: string[];
	/** Cached template snapshot, avoids re-fetching it for every roll. */
	template: {
		diceType?: string;
		critical?: Critical;
		customCritical?: Record<string, CustomCritical>;
	};
	/** Named damage/skill dice formulas. */
	damage?: Record<string, string>;
	private?: boolean;
	avatar?: string;
	/** Channel ID storing the character sheet message. */
	channel?: string;
	messageId?: string;
	/** True when this is a template-only placeholder, not a real registered user. */
	isFromTemplate?: boolean;
}

export type CharacterData = {
	charName?: string | null;
	messageId: UserMessageId;
	damageName?: string[];
	isPrivate?: boolean;
	userId?: string;
};

export type CharDataWithName = Record<string, CharacterData>;

export type UserDatabase = Record<string, UserData[]>;

export type CustomCriticalRoll = CustomCritical & {
	/** Set when the original value was itself a dice throw. */
	dice?: {
		originalDice: string;
		rollValue: string;
	};
};

/** Same shape as `GuildData`, but `lang` is a plain string (avoids importing discord.js in non-bot packages). */
export type ApiGuildData = Omit<GuildData, "lang"> & { lang?: string };

export type Snippets = Record<string, string>;

export type UserSettings = Record<string, UserSettingsData>;

export type UserSettingsData = {
	createLinkTemplate: TemplateResult;
	snippets?: Snippets;
	attributes?: Record<string, number | string>;
	/** Timestamp (ms) of the last DM warning about a failed comment-edit sync; throttles repeat warnings. */
	commentEditWarnedAt?: number;
} & Partial<UserOptionValues>;

export type UserPreferences = {
	favoris?: string[];
	/** Roll display outside servers with the bot (account install, DMs). */
	rollDisplay?: RollDisplay;
} & AccountSettings;

/** Account settings: options are defaults everywhere, the rest applies only outside servers. */
export type AccountSettings = {
	sortOrder?: SortOrder;
	snippets?: Snippets;
	attributes?: Record<string, number | string>;
} & Partial<UserOptionValues>;

/** Parsed `allowSelfRegister`: `true`, `"moderation"`, `"true_channel"` or `"moderation_channel"`. */
export interface SelfRegisterAllowance {
	allowSelfRegister: boolean;
	disallowChannel: boolean;
	moderation: boolean;
}

/** Playground import sources: account attributes and servers where the user has data. */
export interface ApiImportSources {
	attributes?: Record<string, number | string>;
	guilds: {
		id: string;
		name: string;
		icon: string | null;
		attributes?: Record<string, number | string>;
		characters: number;
		/** False when the user left the server. */
		member: boolean;
	}[];
}

export interface ApiAccountCharacter {
	charName: string | null;
	isPrivate: boolean;
	discordLink: string;
	stats: { name: string; value: string }[] | null;
	damage: { name: string; value: string }[] | null;
}

/** Everything stored for a user, server by server (including servers they left). */
export interface ApiAccountData {
	userId: string;
	account: UserPreferences;
	guilds: {
		id: string;
		name: string;
		icon: string | null;
		member: boolean;
		settings?: UserSettingsData;
		criticalCount?: Count;
		characters: ApiAccountCharacter[];
	}[];
}
