import { LRUCache } from "lru-cache";
import { isSafe } from "redos-detector";
import { createRegexFromText, regexTest } from "./regex";

const REDOS_TIMEOUT_MS = 200;

/** Checks that a user-supplied regex can't freeze the event loop (catastrophic backtracking). */
export function isRegexSafe(pattern: string, flags = ""): boolean {
	try {
		return isSafe(new RegExp(pattern, flags), { timeout: REDOS_TIMEOUT_MS }).safe;
	} catch {
		return false;
	}
}

const editPrefixes = new LRUCache<string, { regex?: RegExp }>({ max: 500 });

/** Regex of a comment edit prefix: `$/regex/flags$` when safe, else the text escaped; undefined when unsafe. */
export function editPrefixRegex(prefix: string): RegExp | undefined {
	let cached = editPrefixes.get(prefix);
	if (!cached) {
		cached = { regex: buildEditPrefix(prefix) };
		editPrefixes.set(prefix, cached);
	}
	return cached.regex;
}

function buildEditPrefix(prefix: string) {
	if (!regexTest(prefix)) return new RegExp(`^${RegExp.escape(prefix)}`);
	try {
		const regex = createRegexFromText(prefix);
		return isRegexSafe(regex.source, regex.flags) ? regex : undefined;
	} catch {
		return undefined;
	}
}
