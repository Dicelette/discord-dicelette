import vm from "node:vm";
import { createRegexFromText, regexTest } from "./regex";

/** Strings shaped to trigger catastrophic backtracking, regardless of the pattern's actual target characters. */
const REDOS_PROBES = [
	`${"a".repeat(50)}!`,
	`${" ".repeat(50)}!`,
	`${"ab".repeat(30)}!`,
	`${"(".repeat(50)}!`,
	`${"0".repeat(50)}!`,
];

const REDOS_TIMEOUT_MS = 80;

/** Checks that a user-supplied regex can't freeze the event loop, via adversarial inputs run with a hard timeout. */
export function isRegexSafe(pattern: string, flags = ""): boolean {
	try {
		new RegExp(pattern, flags);
	} catch {
		return false;
	}
	for (const input of REDOS_PROBES) {
		try {
			vm.runInNewContext(
				"new RegExp(pattern, flags).test(input)",
				{ flags, input, pattern },
				{ timeout: REDOS_TIMEOUT_MS }
			);
		} catch {
			return false;
		}
	}
	return true;
}

const editPrefixes = new Map<string, RegExp | undefined>();

/** Regex of a comment edit prefix: `$/regex/flags$` when safe, else the text escaped; undefined when unsafe. */
export function editPrefixRegex(prefix: string): RegExp | undefined {
	if (!editPrefixes.has(prefix)) {
		if (editPrefixes.size >= 500) editPrefixes.clear();
		editPrefixes.set(prefix, buildEditPrefix(prefix));
	}
	return editPrefixes.get(prefix);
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
