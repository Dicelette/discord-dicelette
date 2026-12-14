import { validateAttributeEntry, validateSnippetEntry } from "@dicelette/helpers";
import {
	getUserOptionKeys,
	parseUserOption,
	type UserOptionKey,
	type UserSettingsData,
} from "@dicelette/types";
import { editPrefixRegex } from "@dicelette/utils";
import { validateEntries } from "./utils";

type StoredConfig = Partial<Pick<UserSettingsData, "attributes" | "snippets">> &
	Partial<Pick<UserSettingsData, UserOptionKey>>;

/** Writes `value` at `key` of the user entry; `undefined` removes it. */
export type ConfigWriter = (
	key: "snippets" | "attributes" | UserOptionKey,
	value: unknown
) => void;

export type ConfigError = { error: string } | { errors: Record<string, string> };

type ValidateBody = {
	type?: unknown;
	entries?: unknown;
	attributes?: Record<string, number | string>;
	ignoreNotfound?: unknown;
};

export function validateUserEntries(
	body: ValidateBody,
	stored: StoredConfig | undefined
): ConfigError | { valid: Record<string, unknown>; errors: Record<string, string> } {
	const { type, entries, attributes, ignoreNotfound } = body;
	if (type !== "snippets" && type !== "attributes")
		return { error: "Invalid type: must be 'snippets' or 'attributes'" };
	if (!entries || typeof entries !== "object" || Array.isArray(entries))
		return { error: "Invalid entries format" };
	if (ignoreNotfound !== undefined && typeof ignoreNotfound !== "string")
		return { error: "Invalid ignoreNotfound format" };

	const replaceUnknown =
		ignoreNotfound !== undefined
			? ignoreNotfound.trim() || undefined
			: stored?.ignoreNotfound;
	const userAttrs = attributes ?? stored?.attributes;
	const validateFn =
		type === "attributes"
			? (name: string, value: unknown) =>
					validateAttributeEntry(name, value, userAttrs ?? {})
			: (_name: string, value: unknown) =>
					validateSnippetEntry(value, userAttrs, replaceUnknown);
	return validateEntries(entries as Record<string, unknown>, validateFn);
}

/** Validates then stores snippets, attributes and player options; nothing is written on error. */
export function applyUserConfig(
	body: Record<string, unknown>,
	stored: StoredConfig | undefined,
	write: ConfigWriter,
	account = false
): ConfigError | undefined {
	const { snippets, attributes } = body;
	const options = new Map<UserOptionKey, string | boolean | undefined>();
	for (const key of getUserOptionKeys(account)) {
		if (body[key] === undefined) continue;
		const parsed = parseUserOption(key, body[key]);
		if (!parsed.ok) return { error: parsed.error };
		const prefix = key === "prefixEditComment" && parsed.value;
		if (typeof prefix === "string" && !editPrefixRegex(prefix))
			return { error: "prefixEditComment is too complex and could freeze the bot" };
		options.set(key, parsed.value);
	}

	let validAttributes: Record<string, number | string> | undefined;
	if (attributes !== undefined) {
		if (!isRecord(attributes)) return { error: "Invalid attributes format" };
		// The new map replaces the stored one: formulas may only reference its own entries.
		const replacement = Object.fromEntries(
			Object.entries(attributes).filter(
				([, value]) => typeof value === "number" || typeof value === "string"
			)
		) as Record<string, number | string>;
		const { valid, errors } = validateEntries(attributes, (name, value) =>
			validateAttributeEntry(name, value, replacement)
		);
		if (Object.keys(errors).length > 0) return { errors };
		validAttributes = valid as Record<string, number | string>;
	}

	let validSnippets: Record<string, unknown> | undefined;
	if (snippets !== undefined) {
		if (!isRecord(snippets)) return { error: "Invalid snippets format" };
		const replaceUnknown = options.has("ignoreNotfound")
			? (options.get("ignoreNotfound") as string | undefined)
			: stored?.ignoreNotfound;
		const { valid, errors } = validateEntries(snippets, (_name, value) =>
			validateSnippetEntry(value, validAttributes ?? stored?.attributes, replaceUnknown)
		);
		if (Object.keys(errors).length > 0) return { errors };
		validSnippets = valid;
	}

	if (validSnippets !== undefined) write("snippets", validSnippets);
	if (validAttributes !== undefined) write("attributes", validAttributes);
	for (const [key, value] of options) write(key, value);
	return undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
