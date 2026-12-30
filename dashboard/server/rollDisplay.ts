import { DISCORD_FLAG_DEFAULTS, type FlagSymbols, SortOrder } from "@dicelette/core";
import { templateIssues } from "@dicelette/parse_result";
import type { RollDisplay, VerdictLabel } from "@dicelette/types";

const VERDICT_LABELS: VerdictLabel[] = [
	"success",
	"failure",
	"criticalSuccess",
	"criticalFailure",
];
const MAX_LABEL = 64;
const MAX_TEMPLATE = 600;
const MAX_FLAG_SYMBOL = 8;
/** Allowed values, the default first (not stored). */
const CHOICES = {
	player: ["both", "character", "mention"],
	commentPosition: ["line", "inline"],
} satisfies Partial<Record<keyof RollDisplay, string[]>>;

/** Keeps the known roll display fields; `false` when one is malformed, undefined when empty. */
export function cleanRollDisplay(value: unknown): RollDisplay | undefined | false {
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
	if (advanced) {
		// The header must name the author, so comment edits and critical counts can find them.
		const issues = templateIssues(template);
		if (!template || issues.author || issues.roll) return false;
	}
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
		const { labels: raw } = input;
		if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return false;
		const labels = raw as Record<string, unknown>;
		for (const key of VERDICT_LABELS) {
			const label = labels[key];
			if (label === undefined) continue;
			if (typeof label !== "string" || label.length > MAX_LABEL) return false;
			if (label.trim()) clean.labels = { ...clean.labels, [key]: label.trim() };
		}
	}
	if (input.flagSymbols !== undefined) {
		const flagSymbols = cleanFlagSymbols(input.flagSymbols);
		if (flagSymbols === false) return false;
		if (flagSymbols) clean.flagSymbols = flagSymbols;
	}
	return Object.keys(clean).length ? clean : undefined;
}

/** Known flags differing from their default; a backtick would break the code span of the details. */
function cleanFlagSymbols(value: unknown): FlagSymbols | undefined | false {
	if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
	const clean: FlagSymbols = {};
	for (const [flag, symbol] of Object.entries(value)) {
		if (!Object.hasOwn(DISCORD_FLAG_DEFAULTS, flag)) return false;
		if (
			typeof symbol !== "string" ||
			symbol.length > MAX_FLAG_SYMBOL ||
			symbol.includes("`")
		)
			return false;
		const key = flag as keyof typeof DISCORD_FLAG_DEFAULTS;
		if (symbol !== DISCORD_FLAG_DEFAULTS[key]) clean[key] = symbol;
	}
	return Object.keys(clean).length ? clean : undefined;
}

const SORT_ORDERS = Object.values(SortOrder) as string[];

/** A stored sort order; `false` when invalid, undefined when unsorted. */
export function cleanSortOrder(value: unknown): SortOrder | undefined | false {
	return value === SortOrder.None ? undefined : cleanSortPool(value);
}

/** Same for bulk/shared results, where `none` is kept: it overrides the dice order. */
export function cleanSortPool(value: unknown): SortOrder | undefined | false {
	if (value == null) return undefined;
	return SORT_ORDERS.includes(value as string) ? (value as SortOrder) : false;
}
