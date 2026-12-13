import * as Djs from "discord.js";
import { describe, expect, it } from "vitest";
import { replaceRollComment } from "../src/edit_comment";
import type { Server } from "../src/interfaces";
import { ResultAsText } from "../src/result_as_text";
import { rollUntil } from "./helpers";

const DATA: Server = {
	lang: Djs.Locale.EnglishUS,
	userId: "mara__li",
};

const AUTHOR_ID = "189390243676422144";

describe("replaceRollComment", () => {
	it("inserts a new comment line right after the mention when the roll had none", () => {
		const result = rollUntil("1d20");
		const res = new ResultAsText(result, DATA);
		const original = res.onMessageSend(undefined, AUTHOR_ID);
		const originalLines = original.split("\n");

		const updated = replaceRollComment(original, "nouveau commentaire");
		expect(updated).toBeDefined();
		const updatedLines = updated!.split("\n");

		expect(updatedLines).toHaveLength(originalLines.length + 1);
		expect(updatedLines[0]).toBe(originalLines[0]);
		expect(updatedLines[1]).toBe(" *nouveau commentaire*");
		expect(updatedLines.slice(2)).toEqual(originalLines.slice(1));
	});

	it("replaces an existing comment in place, leaving the dice lines untouched", () => {
		const result = { ...rollUntil("1d20"), comment: "ancien" };
		const res = new ResultAsText(result, DATA);
		const original = res.onMessageSend(undefined, AUTHOR_ID);
		const originalLines = original.split("\n");
		expect(originalLines[1]).toContain("*ancien*");

		const updated = replaceRollComment(original, "nouveau");
		const updatedLines = updated!.split("\n");

		expect(updatedLines).toHaveLength(originalLines.length);
		expect(updatedLines[1]).toBe(" *nouveau*");
		expect(updatedLines.slice(2)).toEqual(originalLines.slice(2));
	});

	it("appends the comment to a lone infoRoll header line instead of inserting a new one", () => {
		const result = rollUntil("1d45");
		const res = new ResultAsText(result, DATA, undefined, undefined, {
			name: "Dexterite",
			standardized: "dexterite",
		});
		const original = res.onMessageSend(undefined, AUTHOR_ID);
		const originalLines = original.split("\n");
		expect(originalLines[1].trim()).toBe("[__Dexterite__]");

		const updated = replaceRollComment(original, "avec un bonus");
		const updatedLines = updated!.split("\n");

		expect(updatedLines).toHaveLength(originalLines.length);
		expect(updatedLines[1]).toBe(`${originalLines[1]} *avec un bonus*`);
		expect(updatedLines.slice(2)).toEqual(originalLines.slice(2));
	});

	it("replaces the comment when it shares a line with the infoRoll header", () => {
		const result = { ...rollUntil("1d45"), comment: "cc" };
		const res = new ResultAsText(result, DATA, undefined, undefined, {
			name: "Dexterite",
			standardized: "dexterite",
		});
		const original = res.onMessageSend(undefined, AUTHOR_ID);
		const originalLines = original.split("\n");
		expect(originalLines[1]).toBe("[__Dexterite__] *cc*");

		const updated = replaceRollComment(original, "nouveau");
		const updatedLines = updated!.split("\n");

		expect(updatedLines).toHaveLength(originalLines.length);
		expect(updatedLines[1]).toBe("[__Dexterite__] *nouveau*");
		expect(updatedLines.slice(2)).toEqual(originalLines.slice(2));
	});

	it("replaces the whole comment when it holds asterisks", () => {
		const original = "**__Aria__** (*<@42>*)\n *hello *world**\n  **Success** — `[17]`";
		expect(replaceRollComment(original, "new")).toBe(
			"**__Aria__** (*<@42>*)\n *new*\n  **Success** — `[17]`"
		);
	});

	it("sanitizes the incoming reply text (newlines, leading #, stray asterisks)", () => {
		const result = rollUntil("1d20");
		const res = new ResultAsText(result, DATA);
		const original = res.onMessageSend(undefined, AUTHOR_ID);

		const updated = replaceRollComment(original, "# damage\nreally *strong*");
		expect(updated!.split("\n")[1]).toBe(" *damage really \\*strong\\**");
	});

	it("returns undefined for an empty (or whitespace-only) reply", () => {
		const result = rollUntil("1d20");
		const res = new ResultAsText(result, DATA);
		const original = res.onMessageSend(undefined, AUTHOR_ID);

		expect(replaceRollComment(original, "   ")).toBeUndefined();
	});

	it("returns undefined for content that isn't a recognizable roll message", () => {
		expect(replaceRollComment("just one line", "comment")).toBeUndefined();
	});
});
