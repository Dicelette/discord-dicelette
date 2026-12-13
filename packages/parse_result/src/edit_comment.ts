import type { RollDisplay } from "@dicelette/types";
import { ROLL_MENTION_PATTERN } from "@dicelette/utils";
import { stripCommentPrefix } from "./comment_utils";
import {
	AUTHOR_KEYS,
	HEADER_KEYS,
	LINE_KEYS,
	messageTemplate,
	renderHeader,
	templateAuthor,
	templateLinePattern,
} from "./display";

const ITALIC = /(?<![*\\])\*(?!\*)((?:\\\*|[^*\n])+)\*(?!\*)/g;
const STAT_LINE = /^\s*\[__.*__\]\s*$/;
const OWN_LINE_COMMENT = /^(\s*(?:\[__.*?__\]\s*)?\*)(?!\*).+(\*)\s*$/;
const INLINE_COMMENT = /( — \*)(?!\*).+(\*)$/;
const COMMENT_PLACEHOLDER = /\{\{\s*comment\s*\}\}/;
const KEY = /\{\{\s*(\w+)\s*\}\}/g;
/** Stands for the other values of the comment's line, to keep only what follows them. */
const OTHER = "\u0001";
const AUTHOR_PLACEHOLDER = new RegExp(`\\{\\{\\s*(?:${AUTHOR_KEYS.join("|")})\\s*\\}\\}`);

/** Rebuilds a roll-result message with its comment replaced by `newComment` (inserting one if there was none),
 * or `undefined` if `content` isn't a roll-result message or `newComment` is empty once sanitized.
 * The comment is found from the server's message template, else as the first italic span that isn't the author mention. */
export function replaceRollComment(
	content: string,
	newComment: string,
	display?: RollDisplay
): string | undefined {
	const sanitized = sanitizeComment(newComment);
	if (!sanitized) return undefined;

	const template = messageTemplate(display);
	const lines = content.split("\n");
	if (lines.length < 2 && !template) return undefined;

	const authorLine = Math.max(
		0,
		lines.findIndex((line) => ROLL_MENTION_PATTERN.test(line))
	);
	if (template) {
		const pattern = templateLinePattern(template, "comment", true);
		const author = templateAuthor(content, template);
		for (const [i, line] of lines.entries()) {
			const span = pattern?.exec(line)?.indices?.groups?.value;
			// The header can look like a comment line when the author is its only value.
			if (!span || (author && line.slice(...span).includes(author))) continue;
			if (isRollLine(line, template)) continue;
			lines[i] = `${line.slice(0, span[0])}${sanitized}${line.slice(span[1])}`;
			return lines.join("\n");
		}
		const bare = bareCommentLine(lines, template, authorLine);
		if (bare !== undefined) {
			lines[bare] = sanitized;
			return lines.join("\n");
		}
		return insertComment(lines, template, sanitized, authorLine);
	}

	// The default layout puts the comment at the end of the author line or alone on the next one.
	for (const [i, pattern] of [
		[authorLine + 1, OWN_LINE_COMMENT],
		[authorLine, INLINE_COMMENT],
	] as const) {
		if (!lines[i] || !pattern.test(lines[i])) continue;
		lines[i] = lines[i].replace(
			pattern,
			(_m, open, close) => `${open}${sanitized}${close}`
		);
		return lines.join("\n");
	}
	const existing = [...content.matchAll(ITALIC)].find((m) => !m[1].startsWith("<@"));
	if (existing?.index !== undefined)
		return `${content.slice(0, existing.index)}*${sanitized}*${content.slice(existing.index + existing[0].length)}`;

	if (display?.commentPosition === "inline") {
		lines[authorLine] = `${lines[authorLine]} — *${sanitized}*`;
		return lines.join("\n");
	}
	const next = authorLine + 1;
	if (next < lines.length && STAT_LINE.test(lines[next]))
		lines[next] = `${lines[next]} *${sanitized}*`;
	else lines.splice(next, 0, ` *${sanitized}*`);
	return lines.join("\n");
}

/** Line of a comment whose template line is a bare `{{comment}}`, which has no markdown to find it by:
 * placed like in the template relative to the author, and not a roll line (an empty comment removes its line). */
function bareCommentLine(lines: string[], template: string, authorLine: number) {
	const templateLines = template.split("\n");
	const at = templateLines.findIndex((l) => /^\s*\{\{\s*comment\s*\}\}\s*$/.test(l));
	const author = templateLines.findIndex((l) => AUTHOR_PLACEHOLDER.test(l));
	if (at < 0 || author < 0) return undefined;
	const i = authorLine + at - author;
	const line = lines[i];
	if (i === authorLine || !line?.trim()) return undefined;
	return isRollLine(line, template) ? undefined : i;
}

/** Rendered from a template line holding a roll value, unless that line also holds the comment. */
function isRollLine(line: string, template: string) {
	return LINE_KEYS.some((key) => {
		const pattern = templateLinePattern(template, key);
		const shared = lineHolds(template, key, "comment");
		return !shared && pattern?.test(line);
	});
}

function lineHolds(template: string, key: string, other: string) {
	const has = (k: string, l: string) => new RegExp(`\\{\\{\\s*${k}\\s*\\}\\}`).test(l);
	return template.split("\n").some((l) => has(key, l) && has(other, l));
}

/** Adds a comment that was empty where the template puts it: at the end of its line when it shares one,
 * else on its own line after the line preceding it in the template. */
function insertComment(
	lines: string[],
	template: string,
	comment: string,
	authorLine: number
) {
	const templateLines = template.split("\n");
	const at = templateLines.findIndex((l) => COMMENT_PLACEHOLDER.test(l));
	if (at < 0) return undefined;
	const commentLine = templateLines[at];
	const keysOf = (line = "") =>
		[...line.matchAll(KEY)].map((m) => m[1]).filter((key) => key !== "comment");
	const others = keysOf(commentLine);
	const empty = Object.fromEntries([...HEADER_KEYS, ...LINE_KEYS].map((k) => [k, ""]));
	if (others.length) {
		const i = lastRendered(lines, template, others);
		const filled = Object.fromEntries(others.map((key) => [key, OTHER]));
		const rendered = renderHeader(commentLine, { ...empty, ...filled, comment });
		const tail = rendered.slice(rendered.lastIndexOf(OTHER) + 1);
		if (i >= 0 && tail.includes(comment)) {
			lines[i] = `${lines[i].trimEnd()}${tail}`;
			return lines.join("\n");
		}
	}
	const before = keysOf(templateLines[at - 1]);
	const previous = before.some((key) => (AUTHOR_KEYS as readonly string[]).includes(key))
		? authorLine
		: lastRendered(lines, template, before);
	lines.splice(
		(previous >= 0 ? previous : authorLine) + 1,
		0,
		renderHeader(commentLine, { ...empty, comment })
	);
	return lines.join("\n");
}

/** Last message line rendered from the template line holding one of `keys`. */
function lastRendered(lines: string[], template: string, keys: string[]) {
	const patterns = keys.map((key) => templateLinePattern(template, key, false, true));
	return lines.findLastIndex((line) => patterns.some((pattern) => pattern?.test(line)));
}

function sanitizeComment(raw: string): string {
	const collapsed = raw.replace(/\r?\n+/g, " ").trim();
	const withoutHash = stripCommentPrefix(collapsed) ?? "";
	return withoutHash.replace(/\*/g, "\\*").trim();
}
