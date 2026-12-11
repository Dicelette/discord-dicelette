import type { RollValues } from "@dicelette/core";
import type { RollDisplay } from "@dicelette/types";

export const LINE_KEYS = ["verdict", "notation", "details", "dice", "total"] as const;
export const HEADER_KEYS = [
	"name",
	"character",
	"player",
	"compare",
	"time",
	"stat",
	"comment",
] as const;
const LINE_PLACEHOLDER = new RegExp(`\\{\\{\\s*(?:${LINE_KEYS.join("|")})\\s*\\}\\}`);
/** Markdown, brackets and quotes wrapping a placeholder, removed with its empty value. */
const OPEN = "(?:[[(*_~|`'\"“‘]|«[ \u00a0\u202f]?)*";
const CLOSE = "(?:[*_~|`\\])'\"”’]|[ \u00a0\u202f]?»)*";
const PLACEHOLDER = new RegExp(`${OPEN}\\{\\{\\s*(\\w+)\\s*\\}\\}${CLOSE}`, "g");
const EMPTY = "\u0000";
/** `#` counts only after a word, not as a heading or `-#`. */
const SEPARATOR = "(?:[—–•|:,←→↔⇐⇒⟵⟶⟷⟸⟹↪↩➜➔➝➞]|(?<=\\S[ \\t]+)#)";
/** Block markdown and shared roll symbols a line can start with. */
const LINE_START = "(?:[ \\t]*(?:>{1,3}|-#|#{1,3}|[※◈✓✕])[ \\t]+)*";

const LEADING_HEADER = new RegExp(
	`^(?:[ \\t]*${OPEN}\\{\\{\\s*(?:${HEADER_KEYS.join("|")})\\s*\\}\\}${CLOSE})*`
);

/** Splits the header placeholders a template line starts with (`{{player}} {{comment}}`) from the rest. */
export function leadingHeader(line: string): [string, string] {
	const head = LEADING_HEADER.exec(line)?.[0] ?? "";
	return [head, line.slice(head.length)];
}

/** Message template of the server, the advanced mode; undefined uses the simple options. */
export function messageTemplate(display?: RollDisplay): string | undefined {
	if (!display?.advanced || !display.template?.trim()) return undefined;
	return display.template.replaceAll("\\n", "\n");
}

/** Line template of the presenter for the simple options; undefined keeps the default. */
export function rollFormat(display?: RollDisplay): string | undefined {
	if (!display?.hideNotation && !display?.hideDetails) return undefined;
	const parts = [
		display.hideNotation ? undefined : "{{notation}}",
		display.hideDetails ? undefined : "{{details}}",
	]
		.filter(Boolean)
		.join(" ⟶ ");
	return `{{verdict}} — ${parts ? `${parts} = ` : ""}{{total}}`;
}

/** Header template for the simple options; undefined keeps the default header. */
export function headerFormat(display?: RollDisplay): string | undefined {
	if (!display?.player && !display?.commentPosition) return undefined;
	return display.commentPosition === "inline"
		? "{{name}} {{compare}} • {{time}} — {{comment}}\n{{stat}}"
		: "{{name}} {{compare}} • {{time}}\n{{stat}} {{comment}}";
}

const BLOCK_PREFIX = /^[ \t]*(?:(?:>{1,3}|-#|#{1,3})[ \t]+)?/;

/** Puts the result lines after the indentation and block markdown (`> `, `-# `…) starting the template's roll lines. */
export function withBlockPrefix(block: string, line: string) {
	const prefix = BLOCK_PREFIX.exec(block)?.[0];
	return prefix ? `${prefix}${line.replace(prefix, "")}` : line;
}

/** Splits a message template around its roll lines, the block repeated for each result. */
export function splitTemplate(template: string) {
	const lines = template.split("\n");
	const first = lines.findIndex((line) => LINE_PLACEHOLDER.test(line));
	if (first < 0) return { before: template, block: undefined, after: "" };
	const last = lines.findLastIndex((line) => LINE_PLACEHOLDER.test(line));
	return {
		before: lines.slice(0, first).join("\n"),
		block: lines.slice(first, last + 1).join("\n"),
		after: lines.slice(last + 1).join("\n"),
	};
}

/** Raw roll values, without the markdown of the default display. */
export function rawValues(values: RollValues): RollValues {
	const raw = (text?: string) => text?.replaceAll("`", "").replaceAll("**", "");
	return Object.fromEntries(
		LINE_KEYS.map((key) => [key, raw(values[key])])
	) as RollValues;
}

/** Fills the placeholders found in `values`, leaving the others; an empty one is marked for {@link renderHeader}. */
export function fillTemplate(text: string, values: Record<string, string | undefined>) {
	return text.replace(PLACEHOLDER, (match, key: string) => {
		if (!(key in values)) return match;
		const value = values[key];
		return value ? match.replace(/\{\{\s*\w+\s*\}\}/, () => value) : EMPTY;
	});
}

/** Rules of {@link renderHeader}, applied in order. */
const EMPTIED = {
	/** A line left empty hands its start over to a next line starting with a separator. */
	line: new RegExp(
		`^(${LINE_START}(?:[ \\t]*${EMPTY})+)[ \\t]*\\n(?=[ \\t]*${SEPARATOR})`,
		"gm"
	),
	/** No separator before the empty values: drop the one after them. */
	after: new RegExp(
		`(?<=[^ \\t${EMPTY}])(?<!${SEPARATOR})(?:[ \\t]*${EMPTY})+[ \\t]*${SEPARATOR}(?![ \\t]*${EMPTY})`,
		"g"
	),
	before: new RegExp(
		`[ \\t]*${SEPARATOR}[ \\t]*${EMPTY}(?=[ \\t]*(?:${SEPARATOR}|${EMPTY}|$))`,
		"g"
	),
	start: new RegExp(
		`^([ \\t]*${LINE_START})(?:[ \\t]*${EMPTY})+[ \\t]*(?:${SEPARATOR}[ \\t]*)?`
	),
};

/** Renders a template line by line: an empty value drops its markdown, the separator before it
 * when nothing follows up to the next one (else the one after it), and lines left empty. */
export function renderHeader(
	template: string,
	values: Record<string, string | undefined>
) {
	const rendered: string[] = [];
	// Lines indented under a line left empty take its indentation.
	let parent: string | undefined;
	for (const raw of fillTemplate(template.replaceAll("\\n", "\n"), values)
		.replace(EMPTIED.line, "$1 ")
		.split("\n")) {
		const line = raw
			.replace(EMPTIED.after, " ")
			.replace(EMPTIED.before, "")
			.replace(EMPTIED.start, "$1")
			.replaceAll(EMPTY, "")
			.replace(/(\S) {2,}/g, "$1 ")
			.trimEnd();
		const indent = indentOf(raw);
		if (parent !== undefined && indent.length <= parent.length) parent = undefined;
		if (/^(?:-#|#{1,3}|>{1,3})?\s*$/.test(line)) {
			if (parent === undefined && raw.includes(EMPTY)) parent = indent;
			continue;
		}
		rendered.push(parent === undefined ? line : parent + line.slice(indent.length));
	}
	return rendered.join("\n");
}

const indentOf = (line: string) => /^[ \t]*/.exec(line)?.[0] ?? "";

/** Patterns per template and key: karma reads every roll message. */
const linePatterns = new Map<string, RegExp | undefined>();
const MAX_LINE_PATTERNS = 500;

/** Matches a rendered line of `template` holding `key`, capturing its value as the `value` group. */
export function templateLinePattern(
	template: string,
	key: string,
	strict?: boolean
): RegExp | undefined {
	const id = `${key}\u0000${strict ? 1 : 0}\u0000${template}`;
	if (linePatterns.has(id)) return linePatterns.get(id);
	if (linePatterns.size >= MAX_LINE_PATTERNS) linePatterns.clear();
	const pattern = buildLinePattern(template, key, strict);
	linePatterns.set(id, pattern);
	return pattern;
}

function buildLinePattern(template: string, key: string, strict?: boolean) {
	const placeholder = new RegExp(`\\{\\{\\s*${key}\\s*\\}\\}`);
	const line = template.split("\n").find((l) => placeholder.test(l));
	if (!line) return undefined;
	if (strict && !line.replace(/\{\{\s*\w+\s*\}\}/g, "").trim()) return undefined;
	const tokens = line.split(/(\{\{\s*\w+\s*\}\})/);
	const at = tokens.findIndex((token) => placeholder.test(token));
	const toPattern = (part: string[], offset: number) =>
		part
			.map((token, i) => {
				if ((i + offset) % 2 === 0)
					return token
						.trim()
						.split(/\s+/)
						.map((word) => RegExp.escape(word))
						.join("\\s*");
				return placeholder.test(token) ? "(?<value>.+?)" : ".*?";
			})
			.join("\\s*");
	// Everything before the value can vanish with its separator when empty (`{{player}} | {{verdict}}` → `Succès`).
	const before = toPattern(tokens.slice(0, at), 0);
	return new RegExp(`(?:${before}|\\s*)\\s*${toPattern(tokens.slice(at), at)}$`, "d");
}

/** Message template reproducing the simple options, a start for the advanced mode. */
export function defaultTemplate(display: RollDisplay = {}): string {
	const compare = display.hideHeaderCompare ? "" : " (`{{compare}}`)";
	const player = `{{name}}${compare} • {{time}}`;
	const inline = display.commentPosition === "inline";
	const details = [
		display.hideNotation ? undefined : "`{{notation}}`",
		display.hideDetails ? undefined : "`{{details}}`",
	]
		.filter(Boolean)
		.join(" ⟶ ");
	// Same indentation as the simple display.
	return [
		inline ? `${player} — *{{comment}}*` : player,
		inline ? " [__{{stat}}__]" : " [__{{stat}}__] *{{comment}}*",
		`${inline ? " " : "  "}**{{verdict}}** — ${details ? `${details} = ` : ""}\`{{total}}\``,
	].join("\n");
}

export const HELP_GROUPS = [
	{ group: "headerGroup", keys: HEADER_KEYS },
	{ group: "rollGroup", keys: LINE_KEYS },
] as const;

/** Problems of a message template: `author`/`commentFirst`/`roll` block saving, `verdict` only stops the critical counts.
 * `commentFirst`: a mention in the comment would be read as the author. */
export function templateIssues(template?: string) {
	if (!template?.trim()) return {};
	const at = (keys: readonly string[]) =>
		template.search(new RegExp(`\\{\\{\\s*(?:${keys.join("|")})\\s*\\}\\}`));
	const author = at(["name", "player", "character"]);
	const comment = at(["comment"]);
	return {
		author: author < 0,
		commentFirst: comment >= 0 && author >= 0 && comment < author,
		roll: at(LINE_KEYS) < 0,
		verdict: at(["verdict"]) < 0,
	};
}
