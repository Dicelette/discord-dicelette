import { validateCustomFormula } from "@dicelette/core";
import {
	type GuildData,
	SNOWFLAKE_PATTERN,
	type StripOOC,
	type TemplateResult,
} from "@dicelette/types";
import { isRegexSafe } from "@dicelette/utils";
import { Locale } from "discord-api-types/v10";
import { z } from "zod";
import { cleanRollDisplay, cleanSortOrder } from "./rollDisplay";

const snowflake = z.string().regex(SNOWFLAKE_PATTERN, "Invalid Discord ID");
const snowflakes = z.array(snowflake).max(50);
const text = (max = 500) => z.string().max(max);
/** Delays are capped like the dashboard fields (1 hour). */
const delay = z.number().int().min(0).max(3_600_000);

/** Field schemas of `T`: every key needs its schema (a field added to `T` too), and no other key is allowed. */
const fieldsOf =
	<T>() =>
	<S extends { [K in keyof Required<T>]: z.ZodType<T[K] | undefined, unknown> }>(
		fields: S & Record<Exclude<keyof S, keyof T>, never>
	) =>
		fields;

/** Wraps a `clean*` helper returning `false` when the value is malformed. */
const cleaned = <T>(clean: (value: unknown) => T | false, message: string) =>
	z.unknown().transform((value, ctx) => {
		const result = clean(value);
		if (result !== false) return result;
		ctx.addIssue({ code: "custom", message });
		return z.NEVER;
	});

export const templateResultSchema: z.ZodType<TemplateResult> = z.strictObject(
	fieldsOf<TemplateResult>()({
		results: text(),
		final: text(),
		joinResult: text(50),
		format: z.strictObject(
			fieldsOf<TemplateResult["format"]>()({
				name: text(),
				info: text(),
				dice: text(),
				originalDice: text(),
				character: text(),
			})
		),
	})
);

/** Guild settings editable from the dashboard. */
export const GUILD_CONFIG_FIELDS = {
	lang: z.enum(Locale),
	logs: snowflake,
	rollChannel: snowflake,
	disableThread: z.boolean(),
	keepInput: z.boolean(),
	hiddenRoll: z.union([z.boolean(), snowflake]),
	managerId: snowflake,
	deleteAfter: delay,
	timestamp: z.boolean(),
	privateChannel: snowflake,
	autoRole: z.strictObject(
		fieldsOf<NonNullable<GuildData["autoRole"]>>()({
			dice: snowflake.optional(),
			stats: snowflake.optional(),
		})
	),
	context: z.boolean(),
	linkToLogs: z.boolean(),
	allowSelfRegister: z.union([
		z.boolean(),
		z.enum(["true", "false", "moderation", "true_channel", "moderation_channel"]),
		snowflake,
	]),
	validationChannel: snowflake,
	pity: z.number().int().min(0).max(1000),
	disableCompare: z.boolean(),
	sortOrder: cleaned(cleanSortOrder, "Invalid sort order"),
	stripOOC: z
		.strictObject(
			fieldsOf<StripOOC>()({
				regex: text(200).refine(
					(regex) => isRegexSafe(regex, "i"),
					"Regex too complex, it could freeze the bot (catastrophic backtracking)"
				),
				forwardId: snowflake,
				threadMode: z.boolean(),
				timer: delay,
				categoryId: snowflakes,
			})
		)
		.partial(),
	createLinkTemplate: templateResultSchema,
	dashboardAccess: snowflakes,
	customFormula: text().refine(
		(formula) => validateCustomFormula(formula).ok,
		"Invalid formula"
	),
	rollDisplay: cleaned(cleanRollDisplay, "Invalid rollDisplay"),
} satisfies { [K in keyof GuildData]?: z.ZodType<GuildData[K] | undefined, unknown> };

export type GuildConfigKey = keyof typeof GUILD_CONFIG_FIELDS;

export const favoritesSchema = z.object({ favoris: z.array(snowflake).max(200) });

export const templateBodySchema = z.object({
	template: z.record(z.string(), z.unknown()),
	channelId: snowflake,
	publicChannelId: snowflake.or(z.literal("")).nullish(),
	privateChannelId: snowflake.or(z.literal("")).nullish(),
	updateCharacters: z.boolean().optional(),
});

export const csvImportSchema = z.object({
	csvText: z.string().min(1).max(100_000),
	deleteOldMessage: z.boolean().optional(),
});

/** First issue of a failed parse, prefixed with its field. */
export function issueMessage(error: z.ZodError, field?: string) {
	const issue = error.issues[0];
	const path = [field, ...issue.path].filter((part) => part !== undefined).join(".");
	return path ? `Invalid ${path}: ${issue.message}` : issue.message;
}
