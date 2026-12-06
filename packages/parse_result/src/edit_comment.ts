import type { RollDisplay } from "@dicelette/types";
import { ROLL_MENTION_PATTERN } from "@dicelette/utils";
import { stripCommentPrefix } from "./comment_utils";

const ITALIC = /(?<![*\\])\*(?!\*)((?:\\\*|[^*\n])+)\*(?!\*)/g;
const STAT_LINE = /^\s*\[__.*__\]\s*$/;

/** Rebuilds a roll-result message with its comment replaced by `newComment` (inserting one if there was none),
 * or `undefined` if `content` isn't a roll-result message or `newComment` is empty once sanitized.
 * The comment is the first italic span that isn't the author mention, wherever the header layout put it. */
export function replaceRollComment(
	content: string,
	newComment: string,
	display?: RollDisplay
): string | undefined {
	const sanitized = sanitizeComment(newComment);
	if (!sanitized) return undefined;

	const lines = content.split("\n");
	if (lines.length < 2) return undefined;

	const existing = [...content.matchAll(ITALIC)].find((m) => !m[1].startsWith("<@"));
	if (existing?.index !== undefined)
		return `${content.slice(0, existing.index)}*${sanitized}*${content.slice(existing.index + existing[0].length)}`;

	const authorLine = Math.max(
		0,
		lines.findIndex((line) => ROLL_MENTION_PATTERN.test(line))
	);
	if (display?.commentPosition === "inline" && !display.headerTemplate?.trim()) {
		lines[authorLine] = `${lines[authorLine]} — *${sanitized}*`;
		return lines.join("\n");
	}
	const next = authorLine + 1;
	if (next < lines.length && STAT_LINE.test(lines[next]))
		lines[next] = `${lines[next]} *${sanitized}*`;
	else lines.splice(next, 0, ` *${sanitized}*`);
	return lines.join("\n");
}

function sanitizeComment(raw: string): string {
	const collapsed = raw.replace(/\r?\n+/g, " ").trim();
	const withoutHash = stripCommentPrefix(collapsed) ?? "";
	return withoutHash.replace(/\*/g, "\\*").trim();
}
