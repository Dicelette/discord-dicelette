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
			lines[i] = `${line.slice(0, span[0])}${sanitized}${line.slice(span[1])}`;
			return lines.join("\n");
		}
		const bare = bareCommentLine(lines, template, authorLine);
		if (bare !== undefined) {
			lines[bare] = sanitized;
			return lines.join("\n");
		}
		const commentLine = template.split("\n").find((l) => /\{\{\s*comment\s*\}\}/.test(l));
		if (!commentLine) return undefined;
		const empty = Object.fromEntries([...HEADER_KEYS, ...LINE_KEYS].map((k) => [k, ""]));
		lines.splice(
			authorLine + 1,
			0,
			renderHeader(commentLine, { ...empty, comment: sanitized })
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
	const isRoll = LINE_KEYS.some((key) => templateLinePattern(template, key)?.test(line));
	return isRoll ? undefined : i;
}

function sanitizeComment(raw: string): string {
	const collapsed = raw.replace(/\r?\n+/g, " ").trim();
	const withoutHash = stripCommentPrefix(collapsed) ?? "";
	return withoutHash.replace(/\*/g, "\\*").trim();
}
