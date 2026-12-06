import type { RollDisplay } from "@dicelette/types";
import * as Djs from "discord.js";
import { describe, expect, it } from "vitest";
import { rollFormat } from "../src/display";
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
