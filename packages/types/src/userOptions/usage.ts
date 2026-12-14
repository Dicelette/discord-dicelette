import { USER_OPTIONS } from "./options";
import type {
	ParsedUserOption,
	UserOptionDef,
	UserOptionKey,
	UserOptionSection,
	UserOptionStore,
} from "./types";

export function getUserOption(key: UserOptionKey): UserOptionDef {
	return USER_OPTIONS[key];
}

export const USER_OPTION_KEYS = Object.keys(USER_OPTIONS) as UserOptionKey[];

/** Options editable on a server, or on the account when `account` is set. */
export function getUserOptionKeys(account = false) {
	return USER_OPTION_KEYS.filter((key) => account || !getUserOption(key).accountOnly);
}

export function getUserOptionsBySection(section: UserOptionSection, account = false) {
	return getUserOptionKeys(account).filter(
		(key) => getUserOption(key).section === section
	);
}

/** `value: undefined` means the option must be unset. */
export function parseUserOption(key: UserOptionKey, raw: unknown): ParsedUserOption {
	const def = getUserOption(key);
	if (def.kind === "boolean")
		return typeof raw === "boolean"
			? { ok: true, value: raw }
			: { error: `${key} must be a boolean`, ok: false };

	if (typeof raw !== "string") return { error: `${key} must be a string`, ok: false };
	const value = raw.trim();
	if (!value) return { ok: true, value: undefined };
	const error = def.validate?.(value);
	return error ? { error, ok: false } : { ok: true, value };
}

export function storeUserOption(
	store: UserOptionStore,
	guildId: string,
	userId: string,
	key: UserOptionKey,
	value: string | boolean | undefined
) {
	storeAt(store, guildId, `${userId}.${key}`, value);
}

/** Sets `value` at `path` of the entry `id`; `undefined` removes it. */
export function storeAt<P extends string>(
	store: UserOptionStore<NoInfer<P>>,
	id: string,
	path: P,
	value: unknown
) {
	if (value !== undefined) store.set(id, value, path);
	// Enmap throws on a path delete when the entry doesn't exist yet.
	else if (store.has(id, path)) store.delete(id, path);
}
