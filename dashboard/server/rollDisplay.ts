import { SortOrder } from "@dicelette/core";
import type { RollDisplay, VerdictLabel } from "@dicelette/types";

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
const ROLL_PLACEHOLDER = /\{\{\s*(?:verdict|notation|details|dice|total)\s*\}\}/;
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

const SORT_ORDERS = Object.values(SortOrder) as string[];

/** A stored sort order; `false` when invalid, undefined when unsorted. */
export function cleanSortOrder(value: unknown): SortOrder | undefined | false {
	if (value == null || value === SortOrder.None) return undefined;
	return SORT_ORDERS.includes(value as string) ? (value as SortOrder) : false;
}
