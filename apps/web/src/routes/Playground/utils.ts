import { type CustomCritical, isNumber } from "@dicelette/core";
import { parseCustomCritical, rollCustomCritical } from "@dicelette/parse_result";
import { createFormItemId, resolveFormulaHint } from "@shared";
import type { CustomCriticalEntry } from "./types";

export function newCustomCritical(): CustomCriticalEntry {
	return {
		id: createFormItemId(),
		name: "",
		sign: ">=",
		formula: "",
		onNaturalDice: false,
	};
}

/**
 * Builds the rolled custom-critical record the formatter expects from the UI
 * rows, reusing the bot's `parseCustomCritical` + `rollCustomCritical`.
 */
export function buildCustomCriticals(
	entries: CustomCriticalEntry[]
): Record<string, CustomCritical> {
	const record: Record<string, CustomCritical> = {};
	for (const cc of entries) {
		const name = cc.name.trim();
		const formula = cc.formula.trim();
		if (!name || !formula) continue;
		const prefixed = cc.onNaturalDice ? `(N)${name}` : name;
		const parsed = parseCustomCritical(prefixed, `${cc.sign}${formula}`);
		if (parsed) Object.assign(record, parsed);
	}
	return rollCustomCritical(record) ?? {};
}

export function parseNumber(value: string): number | undefined {
	return isNumber(value) ? Number(value) : undefined;
}

/** Returns `record` with `name → value` added, unchanged if the trimmed name is empty or already present
 * (case-insensitive). Shared by the stat-add row and roll snapshot for identical dedup. */
export function withStat(
	record: Record<string, string>,
	name: string,
	value: string
): Record<string, string> {
	const trimmed = name.trim();
	if (
		!trimmed ||
		Object.keys(record).some((k) => k.toLowerCase() === trimmed.toLowerCase())
	)
		return record;
	return { ...record, [trimmed]: value.trim() };
}

/** Resolves a stat value (a number or, like an attribute, a formula) to a number. */
function resolveStatValue(raw: string, all: Record<string, string>): number | undefined {
	const direct = parseNumber(raw);
	if (direct !== undefined) return direct;
	const hint = resolveFormulaHint(raw.trim(), all);
	return hint.kind === "resolved" ? hint.value : undefined;
}

/** Turns an attribute-style stat record into `{ stats, statsName }`: `stats` is keyed by normalized name (for
 * `$name` lookups), `statsName` keeps original casing for display. */
export function buildStats(entries: Record<string, string>): {
	stats: Record<string, number>;
	statsName: string[];
} {
	const stats: Record<string, number> = {};
	const statsName: string[] = [];
	for (const [rawName, rawValue] of Object.entries(entries)) {
		const name = rawName.trim();
		const value = resolveStatValue(rawValue, entries);
		if (!name || value === undefined) continue;
		stats[name.standardize()] = value;
		statsName.push(name);
	}
	return { stats, statsName };
}

const STAT_KEYS = ["stats", "statistics", "attributes"] as const;

function toStatRecord(value: unknown): Record<string, string> {
	const record: Record<string, string> = {};
	if (!value || typeof value !== "object" || Array.isArray(value)) return record;
	for (const [name, raw] of Object.entries(value)) {
		if (typeof raw === "number" || (typeof raw === "string" && raw.trim()))
			record[name] = String(raw).trim();
	}
	return record;
}

/** Reads statistics from an imported JSON: a flat record, or an object (or array of objects) holding one
 * under `stats`/`statistics`/`attributes`. */
export function statsFromJson(data: unknown): {
	stats: Record<string, string>;
	charName?: string;
} {
	const item = Array.isArray(data) ? data[0] : data;
	if (!item || typeof item !== "object") return { stats: {} };
	const obj = item as Record<string, unknown>;
	const key = STAT_KEYS.find((k) => obj[k] && typeof obj[k] === "object");
	if (!key) return { stats: toStatRecord(obj) };
	const name = obj.charName ?? obj.userName;
	return {
		stats: toStatRecord(obj[key]),
		charName: typeof name === "string" ? name : undefined,
	};
}

/** Character sheet embed fields (`` `12` `` or `` `a+b` = 12 ``) to statistics. */
export function statsFromFields(
	fields: { name: string; value: string }[] | null
): Record<string, string> {
	const record: Record<string, string> = {};
	for (const { name, value } of fields ?? []) {
		const raw = value.removeBacktick().split("=").at(-1)?.trim() ?? "";
		if (parseNumber(raw) !== undefined) record[name.removeBacktick().trim()] = raw;
	}
	return record;
}
