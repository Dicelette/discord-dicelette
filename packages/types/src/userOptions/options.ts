import { validateCustomFormula } from "@dicelette/core";
import { createRegexFromText, regexTest } from "@dicelette/utils";
import type { UserOptionDef } from "./types";

/**
 * Scalar per-user options. Adding an entry types `UserSettingsData`, validates the
 * dashboard PATCH and renders the field. The label lives in `userConfig.<key>.label`; the helper is
 * `userSettings.<key>.description` (or `userConfig.<key>.helper` with a `helperLink`).
 */
export const USER_OPTIONS = {
	customFormula: {
		helperLink: { href: "https://mathjs.org", text: "Mathjs" },
		kind: "string",
		section: "general",
		validate: (value) => {
			const result = validateCustomFormula(value);
			return result.ok ? null : result.error;
		},
	},
	prefixEditComment: {
		kind: "string",
		format: (value) => {
			if (regexTest(value)) {
				const reg = createRegexFromText(value);
				return `/${reg.source}/${reg.flags}`;
			}
			return value;
		},
		section: "general",
		serverOnly: true,
		validate: (value: string) => {
			if (regexTest(value)) {
				try {
					createRegexFromText(value);
					return null;
				} catch (e) {
					return `Invalid regex: ${(e as Error).message}`;
				}
			}
			return null;
		},
	},
	ignoreNotfound: {
		kind: "string",
	},
	sendDmWhenGmRoll: {
		accountOnly: true,
		kind: "boolean",
		section: "general",
	},
} as const satisfies Record<string, UserOptionDef>;
