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

/** Splits a total into its main comparison and the chained ones (`` (__base__) & `⩾ 5` ``). */
export function splitTotal(total?: string): [string | undefined, string] {
	const chained = total && /^(`[^`]*`)(.+)$/s.exec(total);
	return chained ? [chained[1], chained[2]] : [total, ""];
}

/** Markdown closing a placeholder, before the chained comparisons of `{{total}}`: a code span may hold spaces. */
const CLOSING = "(?:[ \\t]*`|[*_~|'\"”’)\\]])*";
/** Comparisons chained after a total by the bot (oppositions, base), with their labels. */
const CHAIN =
	"(?:\\s*\\(__[^_\\n]+__\\))?(?:\\s*&\\s*`[^`\\n]*`(?:\\s*\\(__[^_\\n]+__\\))?)+";
const AFTER = "\u0002";

/** Fills the placeholders found in `values`, leaving the others; an empty one is marked for {@link renderHeader}.
 * `after` goes behind a filled placeholder and the markdown closing it. */
export function fillTemplate(
	text: string,
	values: Record<string, string | undefined>,
	after: Record<string, string> = {}
) {
	for (const key of Object.keys(after))
		text = text.replace(
			new RegExp(`\\{\\{\\s*${key}\\s*\\}\\}${CLOSING}`, "g"),
			(match) => `${match}${AFTER}${key}${AFTER}`
		);
	return text
		.replace(PLACEHOLDER, (match, key: string) => {
			if (!(key in values)) return match;
			const value = values[key];
			return value ? match.replace(/\{\{\s*\w+\s*\}\}/, () => value) : EMPTY;
		})
		.replace(new RegExp(`${AFTER}(\\w+)${AFTER}`, "g"), (_m, key: string) =>
			key in values && values[key] ? (after[key] ?? "") : ""
		);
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

/** Matches a rendered line of `template` holding `key`, capturing its value as the `value` group.
 * `anchored`: the line must start like the template's, and the text before the value is taken greedily,
 * so a comment written before the value can't stand in for it. */
export function templateLinePattern(
	template: string,
	key: string,
	strict?: boolean,
	anchored?: boolean
): RegExp | undefined {
	const id = `${key}\u0000${strict ? 1 : 0}${anchored ? 1 : 0}\u0000${template}`;
	if (linePatterns.has(id)) return linePatterns.get(id);
	if (linePatterns.size >= MAX_LINE_PATTERNS) linePatterns.clear();
	const pattern = buildLinePattern(template, key, strict, anchored);
	linePatterns.set(id, pattern);
	return pattern;
}

const PLACEHOLDER_TOKEN = /(\{\{\s*\w+\s*\}\})/;

/** Template line holding `key`, split into literals (even indexes) and placeholders, with the index of `key`. */
function lineTokens(template: string, keys: readonly string[]) {
	const placeholder = new RegExp(`\\{\\{\\s*(?:${keys.join("|")})\\s*\\}\\}`);
	const line = template.split("\n").find((l) => placeholder.test(l));
	if (!line) return undefined;
	const tokens = line.split(PLACEHOLDER_TOKEN);
	return { line, tokens, at: tokens.findIndex((token) => placeholder.test(token)) };
}

const literal = (token: string) =>
	token
		.trim()
		.split(/\s+/)
		.map((word) => RegExp.escape(word))
		.join("\\s*");

const TOTAL = /\{\{\s*total\s*\}\}/;

/** Pattern of template tokens (literals at even indexes); a literal after `{{total}}` may hold its chained comparisons. */
function tokensPattern(
	tokens: string[],
	placeholder: (token: string, i: number) => string,
	offset = 0
) {
	return tokens
		.map((token, i) => {
			if ((i + offset) % 2) return placeholder(token, i);
			if (!TOTAL.test(tokens[i - 1] ?? "")) return literal(token);
			const close = new RegExp(`^${CLOSING}`).exec(token)?.[0] ?? "";
			return [literal(close), `(?:${CHAIN})?`, literal(token.slice(close.length))]
				.filter(Boolean)
				.join("\\s*");
		})
		.join("\\s*");
}

/** Keeps the `head` first tokens and the last placeholder and literal: chained wildcards
 * (`.*-.*-.*`) backtrack polynomially on lines repeating their separators. */
function squeeze(tokens: string[], head: number) {
	return tokens.length > head + 2
		? [...tokens.slice(0, head), ...tokens.slice(-2)]
		: tokens;
}

/** Pattern of the tokens before a value; optional when a placeholder in them may have vanished with its separator. */
function prefixPattern(tokens: string[], greedy?: boolean) {
	const pattern = tokensPattern(squeeze(tokens, 1), () => (greedy ? ".*" : ".*?"));
	return greedy && tokens.length === 1 ? pattern : `(?:${pattern}|\\s*)`;
}

function buildLinePattern(
	template: string,
	key: string,
	strict?: boolean,
	anchored?: boolean
) {
	const found = lineTokens(template, [key]);
	if (!found) return undefined;
	const { line, tokens, at } = found;
	if (strict && !line.replace(/\{\{\s*\w+\s*\}\}/g, "").trim()) return undefined;
	// Everything before the value can vanish with its separator when empty (`{{player}} | {{verdict}}` → `Succès`),
	// but not the markdown opening the value (` [__{{stat}}__] *{{comment}}*` → ` *atk*`).
	const beforeTokens = tokens.slice(0, at);
	const open = /[[(*_~|`'"“‘]*$/.exec(beforeTokens[at - 1])?.[0] ?? "";
	beforeTokens[at - 1] = beforeTokens[at - 1].slice(
		0,
		beforeTokens[at - 1].length - open.length
	);
	const before = `${prefixPattern(beforeTokens, anchored)}\\s*${literal(open)}`;
	// In italics, the value can't hold a bare `*`: a header in italics isn't the comment.
	const valuePattern = open.endsWith("*")
		? "(?<value>(?:\\\\\\*|[^*\\n])+?)"
		: "(?<value>.+?)";
	// Anchored: only the text right after the value bounds it, as later values may have vanished.
	const next = tokensPattern(tokens.slice(at, at + 2), () => "", 1).slice(3);
	const after =
		anchored && next
			? `(?<value>.+?)(?:\\s*${next}|\\s*$)`
			: tokensPattern(
					squeeze(tokens.slice(at), 2),
					(_token, i) => (i ? ".*?" : valuePattern),
					1
				);
	// Anchored lines may go on after the value's line.
	return new RegExp(
		`${anchored ? "^\\s*" : ""}${before}\\s*${after}${anchored ? "" : "$"}`,
		"d"
	);
}

export const AUTHOR_KEYS = ["name", "player", "character"] as const;
const mention = (id: string, link: string) =>
	`[*_~\`'"]*(?:<@!?(${id}\\d+)>|\\[[^\\n]*?\\]\\(<?https:\\/\\/discord\\.com\\/users\\/(${link}\\d+))`;
/** Author value: a mention or a link to the profile, else `Name (<@id>)` (the name may hold brackets). */
const AUTHOR_VALUE = `(?:(?=${mention("?:", "?:")})|[^\\n]*?\\()${mention("?<id>", "?<link>")}`;
const authorPatterns = new Map<string, { pattern: RegExp; last: boolean } | undefined>();

/** Author of a message rendered by `template`, read on the line of its first author placeholder:
 * the last matching line when `{{comment}}` comes before it, so a comment can't stand in for the author. */
export function templateAuthor(content: string, template: string): string | undefined {
	if (!authorPatterns.has(template)) {
		if (authorPatterns.size >= MAX_LINE_PATTERNS) authorPatterns.clear();
		authorPatterns.set(template, buildAuthorPattern(template));
	}
	const author = authorPatterns.get(template);
	if (!author) return undefined;
	const lines = content.split("\n").map((line) => line.replace(/^\s*[※◈✓✕]\s*/, ""));
	if (author.last) lines.reverse();
	for (const line of lines) {
		const groups = author.pattern.exec(line)?.groups;
		if (groups) return groups.id ?? groups.link;
	}
	return undefined;
}

function buildAuthorPattern(template: string) {
	const found = lineTokens(template, AUTHOR_KEYS);
	if (!found) return undefined;
	const { tokens, at } = found;
	const authorAt = template.indexOf(tokens[at]);
	const commentAt = template.search(/\{\{\s*comment\s*\}\}/);
	return {
		pattern: new RegExp(
			`^\\s*${prefixPattern(tokens.slice(0, at), true)}\\s*${AUTHOR_VALUE}`
		),
		last: commentAt >= 0 && commentAt < authorAt,
	};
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

/** Problems of a message template: `author`/`roll` block saving, `verdict` only stops the critical counts. */
export function templateIssues(template?: string) {
	if (!template?.trim()) return {};
	const lines = template.split("\n");
	// Per line, like `splitTemplate`: a placeholder split over two lines is never filled.
	const has = (keys: readonly string[]) => {
		const placeholder = new RegExp(`\\{\\{\\s*(?:${keys.join("|")})\\s*\\}\\}`);
		return lines.some((line) => placeholder.test(line));
	};
	return {
		author: !has(AUTHOR_KEYS),
		roll: !has(LINE_KEYS),
		verdict: !has(["verdict"]),
	};
}
