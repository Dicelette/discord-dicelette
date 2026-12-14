import type { USER_OPTIONS } from "./options";

type OptionBase = {
	/** Rendered automatically in this dashboard section. Options without it are handled by hand. */
	section?: "general";
	/** Only works on servers with the bot (it reads the players' messages). */
	serverOnly?: true;
	/** Account setting only, never stored per server. */
	accountOnly?: true;
};

type StringOption = OptionBase & {
	kind: "string";
	/** Returns an error message, or `null` when the value is valid. */
	validate?: (value: string) => string | null;
	helperLink?: { href: string; text: string };
	format?: (value: string) => string;
};

type BooleanOption = OptionBase & {
	kind: "boolean";
};

export type UserOptionDef = StringOption | BooleanOption;

export type UserOptionSection = NonNullable<OptionBase["section"]>;

type OptionValueByKind = { string: string; boolean: boolean };

export type UserOptionKey = keyof typeof USER_OPTIONS;

export type UserOptionValues = {
	[K in UserOptionKey]: OptionValueByKind[(typeof USER_OPTIONS)[K]["kind"]];
};

export type ParsedUserOption =
	{ ok: true; value: string | boolean | undefined } | { ok: false; error: string };

export type UserOptionStore<P extends string = string> = {
	set(id: string, value: unknown, path: P): unknown;
	has(id: string, path: P): boolean;
	delete(id: string, path: P): unknown;
};
