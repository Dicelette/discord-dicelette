import type { RollDisplay } from "@dicelette/types";
import * as Djs from "discord.js";
import { describe, expect, it } from "vitest";
import { renderHeader, rollFormat } from "../src/display";
import { replaceRollComment } from "../src/edit_comment";
import { ResultAsText } from "../src/result_as_text";
import { rollUntil } from "./helpers";

function render(dice: string, rollDisplay: RollDisplay) {
	const res = rollUntil(dice, (r) => r.total === 4);
	const text = new ResultAsText(res, {
		lang: Djs.Locale.EnglishUS,
		config: { rollDisplay },
	});
	return text.onMessageSend(undefined, "42");
}

describe("rollFormat", () => {
	it("keeps the default without settings", () => {
		expect(rollFormat()).toBeUndefined();
		expect(rollFormat({ labels: { success: "Yes" } })).toBeUndefined();
	});

	it("builds a template from the toggles", () => {
		expect(rollFormat({ hideNotation: true })).toBe(
			"{{verdict}} — {{details}} = {{total}}"
		);
		expect(rollFormat({ hideNotation: true, hideDetails: true })).toBe(
			"{{verdict}} — {{total}}"
		);
	});

	it("prefers the advanced template", () => {
		expect(rollFormat({ hideNotation: true, template: "{{total}}" })).toBe("{{total}}");
	});
});

describe("ResultAsText with display settings", () => {
	it("hides the notation and the header comparison", () => {
		const text = render("1d20>=10", { hideNotation: true, hideHeaderCompare: true });
		expect(text).toBe("*<@42>*\n **Failure** — `[4]` = `[4] ⩽ 10`");
	});

	it("uses the server's verdict labels", () => {
		expect(render("1d20>=10", { labels: { failure: "Raté" } })).toContain("**Raté** —");
	});

	it("applies an advanced template", () => {
		const text = render("1d20+0", { template: "{{total}} ← {{notation}}" });
		expect(text).toBe("*<@42>*\n ` [4] ` ← `1d20+0`");
	});
});

function header(rollDisplay: RollDisplay, comment?: string, charName = "aria") {
	const res = { ...rollUntil("1d20"), comment };
	const text = new ResultAsText(
		res,
		{ lang: Djs.Locale.EnglishUS, config: { rollDisplay } },
		undefined,
		charName
	);
	return text.onMessageSend(undefined, "42").split("\n");
}

describe("roll header", () => {
	it("drops dangling separators and empty lines", () => {
		expect(
			renderHeader("-# {{time}}\n{{name}} • {{time}} — {{comment}}", {
				name: "A",
				comment: "",
			})
		).toBe("A");
	});

	it("names the player as configured", () => {
		expect(header({ player: "both" })[0]).toBe("**__Aria__** (*<@42>*)");
		expect(header({ player: "mention" })[0]).toBe("*<@42>*");
		expect(header({ player: "character" })[0]).toBe(
			"[**__Aria__**](https://discord.com/users/42)"
		);
	});

	it("puts the comment on its own line or next to the player", () => {
		expect(header({ player: "mention" }, "hit").slice(0, 2)).toEqual([
			"*<@42>*",
			"*hit*",
		]);
		expect(header({ commentPosition: "inline" }, "hit")[0]).toBe(
			"**__Aria__** (*<@42>*) — *hit*"
		);
	});

	it("follows the header template, keeping the author findable", () => {
		expect(header({ headerTemplate: "{{comment}}\n{{character}}" }, "hit")).toContain(
			"[**__Aria__**](https://discord.com/users/42)"
		);
		expect(header({ headerTemplate: "{{character}}" }, undefined, "")[0]).toBe("*<@42>*");
	});

	it("lets comment edits find the comment wherever it is", () => {
		const display: RollDisplay = { commentPosition: "inline" };
		const lines = header(display, "hit");
		expect(replaceRollComment(lines.join("\n"), "new")?.split("\n")[0]).toBe(
			"**__Aria__** (*<@42>*) — *new*"
		);
		const bare = header(display).join("\n");
		expect(replaceRollComment(bare, "new", display)?.split("\n")[0]).toBe(
			"**__Aria__** (*<@42>*) — *new*"
		);
	});
});
