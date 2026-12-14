import type { RollDisplay, UserData } from "@dicelette/types";
import * as Djs from "discord.js";
import { describe, expect, it } from "vitest";
import { isRolling } from "../src/dice_extractor";
import {
	defaultTemplate,
	renderHeader,
	rollFormat,
	templateAuthor,
	templateLinePattern,
} from "../src/display";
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
});

describe("ResultAsText with display settings", () => {
	it("uses the server die flag symbols", () => {
		const res = rollUntil("2d6kh1cs>=1", () => true);
		const text = (rollDisplay: RollDisplay) =>
			new ResultAsText(res, {
				lang: Djs.Locale.EnglishUS,
				config: { rollDisplay },
			}).onMessageSend(undefined, "42");
		expect(text({})).toMatch(/\d▲/);
		const custom = text({ flagSymbols: { "critical-success": "⭐", drop: "x" } });
		expect(custom).toMatch(/\d⭐/);
		expect(custom).toMatch(/\dx⭐/);
	});

	it("hides the notation and the header comparison", () => {
		const text = render("1d20>=10", { hideNotation: true, hideHeaderCompare: true });
		expect(text).toBe("*<@42>*\n **Failure** — `[4]` = `[4] ⩽ 10`");
	});

	it("uses the server's verdict labels", () => {
		expect(render("1d20>=10", { labels: { failure: "Raté" } })).toContain("**Raté** —");
	});

	it("renders the whole message from the advanced template, with raw values", () => {
		const text = render("1d20>=10", {
			advanced: true,
			template: "{{player}} : **{{verdict}}** `{{total}}` ({{notation}})",
			labels: { failure: "Raté" },
		});
		expect(text).toBe("<@42> : **Raté** `[4] ⩽ 10` (1d20)");
	});

	it("shows the rolled dice alone with {{dice}}", () => {
		const text = render("1d20+3", { advanced: true, template: "{{player}} {{dice}}" });
		expect(text).toMatch(/^<@42> \[\d+\]$/);
	});

	it("drops an arrow separator before an empty value", () => {
		const text = render("1d20", {
			advanced: true,
			template: "{{player}} ⟵ {{verdict}} → {{total}}",
		});
		expect(text).toMatch(/^<@42> → \[\d+\]$/);
	});

	it("drops the separator after an empty value with none before it", () => {
		const template = "{{player}} {{comment}} **{{verdict}}**⟵` {{total}} ` ⟵ {{details}}";
		const text = render("1d20+2", { advanced: true, template });
		expect(text).toMatch(/^<@42> ` \[\d+\] ` ⟵ \[\d+\]\+2$/);
	});

	it("shows the header values once when the roll line repeats", () => {
		const template = "{{player}} **{{verdict}}** ⟵ ` {{total}} ` ⟵ {{details}}";
		for (const dice of ["4#d100<=5", "1d20;&+2"]) {
			const lines = new ResultAsText(rollUntil(dice), {
				lang: Djs.Locale.EnglishUS,
				config: { rollDisplay: { advanced: true, template } },
			})
				.onMessageSend(undefined, "42")
				.split("\n");
			expect(lines[0]).toContain("<@42>");
			expect(lines.slice(1).some((line) => line.includes("<@42>"))).toBe(false);
		}
	});

	it("puts the segment comment after the header values", () => {
		const template = "{{player}} {{comment}} **{{verdict}}** ⟵ ` {{total}} `";
		const r = isRolling("d20+5>=15[prout];&+18[caca] # machin");
		const text = new ResultAsText(r!.result, {
			lang: Djs.Locale.EnglishUS,
			config: { rollDisplay: { advanced: true, template } },
		}).onMessageSend(undefined, "42");
		expect(text).toMatch(/^<@42> machin ※ __prout__ — \*\*/);
		expect(text.split("\n")[1]).toMatch(/^◈ __caca__ ⟵ ` \d+ `$/);
	});

	it("drops the separator starting the line after an emptied line", () => {
		const template =
			"{{player}} {{comment}}\n**{{verdict}}** \n⟵ ` {{total}} ` ⟵ {{details}}";
		expect(render("1d20", { advanced: true, template })).toBe("<@42>\n` [4] ` ⟵ [4]");
	});

	it("removes the quotes around an empty value", () => {
		const template = "{{player}} '{{comment}}' « {{stat}} » ` {{total}} `";
		expect(render("1d20", { advanced: true, template })).toBe("<@42> ` [4] `");
	});

	it("shows the stats of a message roll only through {{stat}}", () => {
		const userData = { stats: { vitalité: 45, combat: 40 } } as unknown as UserData;
		const roll = isRolling("1d100<=$vita+$comb", userData, ["vitalité", "combat"])!;
		const text = (template: string) =>
			new ResultAsText(roll.result, {
				lang: Djs.Locale.EnglishUS,
				config: { rollDisplay: { advanced: true, template } },
			}).onMessageSend(undefined, "42");
		expect(text("{{player}} {{comment}}\n` {{total}} `")).not.toContain("Vitalité");
		expect(text("{{player}} {{stat}}\n` {{total}} `")).toMatch(
			/^<@42> Vitalité × Combat\n/
		);
	});

	it("keeps the simple display while the advanced mode is off", () => {
		const text = render("1d20>=10", { template: "{{player}} : {{total}}" });
		expect(text).toBe("*<@42>* (`⩾ 10`)\n **Failure** — `1d20` ⟶ `[4]` = `[4] ⩽ 10`");
	});

	it.each(["1d20>=10", "4#1d100>25", "2d6+3", "1d20;&+2", "1d20;&>10;&+1d4"])(
		"renders the default template like the simple display: %s",
		(dice) => {
			for (const comment of [undefined, "coucou"])
				for (const commentPosition of [undefined, "inline"] as const) {
					const res = { ...rollUntil(dice), comment };
					const text = (rollDisplay: RollDisplay) =>
						new ResultAsText(res, {
							lang: Djs.Locale.EnglishUS,
							config: { rollDisplay },
						}).onMessageSend(undefined, "42");
					const template = defaultTemplate({ commentPosition });
					expect(text({ advanced: true, template })).toBe(text({ commentPosition }));
				}
		}
	);

	it("repeats the roll lines for each result and drops empty values", () => {
		const res = rollUntil("1d20;&+2", (r) => r.total === 4);
		const text = new ResultAsText(res, {
			lang: Djs.Locale.EnglishUS,
			config: {
				rollDisplay: {
					advanced: true,
					template: "-# {{player}} *{{comment}}*\n> {{total}}",
				},
			},
		}).onMessageSend(undefined, "42");
		const lines = text.split("\n");
		expect(lines[0]).toBe("-# <@42>");
		expect(lines.slice(1).every((l) => l.startsWith("> "))).toBe(true);
		expect(lines).toHaveLength(3);
	});
});

function header(
	rollDisplay: RollDisplay,
	comment?: string,
	charName = "aria",
	requireAuthor = true
) {
	const res = { ...rollUntil("1d20"), comment };
	const text = new ResultAsText(
		res,
		{ lang: Djs.Locale.EnglishUS, config: { rollDisplay } },
		undefined,
		charName
	);
	text.requireAuthor = requireAuthor;
	return text.onMessageSend(undefined, "42").split("\n");
}

describe("roll header", () => {
	it("drops dangling separators and empty lines", () => {
		expect(
			renderHeader("-# {{time}}\n{{name}} • {{time}} — {{comment}}\n[__{{stat}}__] ok", {
				name: "A",
				time: "",
				comment: "",
				stat: "",
			})
		).toBe("A\nok");
	});

	it("treats # as a separator, but not as markdown", () => {
		expect(
			renderHeader("-# {{time}}\n# {{name}} # {{time}}\n{{name}} # {{comment}}", {
				name: "A",
				time: "",
				comment: "c",
			})
		).toBe("# A\nA # c");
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

	it("keeps the author findable in the template", () => {
		expect(
			header({ advanced: true, template: "{{comment}}\n{{character}} {{total}}" }, "hit")
		).toEqual([
			"hit",
			expect.stringMatching(/^\[Aria\]\(https:\/\/discord\.com\/users\/42\) \[\d+\]$/),
		]);
		expect(
			header({ advanced: true, template: "{{character}}: {{total}}" }, undefined, "")[0]
		).toMatch(/^<@42>: \[\d+\]$/);
		expect(
			header(
				{ advanced: true, template: "{{character}}: {{total}}" },
				undefined,
				"",
				false
			)[0]
		).toMatch(/^: \[\d+\]$|^\[\d+\]$/);
	});

	it("edits the comment where the template puts it", () => {
		const display: RollDisplay = {
			advanced: true,
			template: "{{player}} — {{total}} — _{{comment}}_",
		};
		const text = header(display, "hit").join("\n");
		expect(text).toMatch(/ — _hit_$/);
		expect(replaceRollComment(text, "new", display)).toMatch(/ — _new_$/);
		const bare = header(display).join("\n");
		expect(bare).not.toContain("—  ");
		expect(replaceRollComment(bare, "new", display)).toBe(`${bare} — _new_`);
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

describe("opposition in the advanced mode", () => {
	it("keeps the chained comparisons out of the total's markdown", () => {
		const res = rollUntil("1d20>=5", (r) => (r.total ?? 0) >= 10);
		const opposition = { sign: ">=", value: 10 } as const;
		const text = (rollDisplay?: RollDisplay) =>
			new ResultAsText(
				res,
				{ lang: Djs.Locale.French, config: { rollDisplay } },
				undefined,
				undefined,
				undefined,
				undefined,
				opposition
			).onMessageSend(undefined, "42");
		const simple = text().split("\n").at(-1);
		const advanced = text({ advanced: true, template: defaultTemplate() })
			.split("\n")
			.at(-1);
		expect(advanced).toBe(simple?.replace(/(\S) {2,}/g, "$1 "));
		expect(advanced).toMatch(/` \(__opposition__\) +& `⩾ 5` \(__base__\)$/);
	});
});

describe("opposition per shared segment", () => {
	it("tests each segment against its own opposition", () => {
		const res = rollUntil(
			"1d100<=80;&+5<=90",
			(r) => (r.segments?.[0]?.total ?? 99) <= 40
		);
		const lines = new ResultAsText(
			res,
			{ lang: Djs.Locale.French },
			undefined,
			undefined,
			undefined,
			undefined,
			[undefined, { sign: "<=", value: 20 }]
		).output.split("\n");
		expect(lines[1]).not.toContain("opposition");
		expect(lines[2]).toMatch(
			/^ ◈ \*\*Échec\*\* — .* ⩾ 20` \(__opposition__\) +& `⩽ 90` \(__base__\)$/
		);
	});
});

describe("advanced template values", () => {
	it("keeps placeholders written in a label", () => {
		const text = render("1d20>=10", {
			advanced: true,
			template: "{{player}} {{verdict}} {{total}}",
			labels: { success: "{{time}}", failure: "{{time}}" },
		});
		expect(text).toContain("{{time}}");
	});
});

describe("comment edit in the advanced mode", () => {
	it("adds a missing comment where the template puts it", () => {
		const display = {
			advanced: true,
			template: "{{player}}\n{{verdict}} ({{total}})\nNote: {{comment}}",
		};
		expect(replaceRollComment("<@42>\nSuccess (17)", "new", display)).toBe(
			"<@42>\nSuccess (17)\nNote: new"
		);
	});

	it("replaces a comment alone on its template line", () => {
		const display = {
			advanced: true,
			template: "{{player}}\n{{comment}}\n{{verdict}} ({{total}})",
		};
		expect(replaceRollComment("<@42>\nold comment\nSuccess (17)", "new", display)).toBe(
			"<@42>\nnew\nSuccess (17)"
		);
		expect(replaceRollComment("<@42>\nSuccess (17)", "new", display)).toBe(
			"<@42>\nnew\nSuccess (17)"
		);
	});

	it("keeps the italics and skips an author-only header", () => {
		const display = { advanced: true, template: defaultTemplate() };
		expect(
			replaceRollComment("*<@42>*\n *atk*\n  **Succès** — `[14]`", "neu", display)
		).toBe("*<@42>*\n *neu*\n  **Succès** — `[14]`");
	});

	it("finds an inline comment when the time is hidden", () => {
		const display = {
			advanced: true,
			template: defaultTemplate({ commentPosition: "inline" }),
		};
		expect(
			replaceRollComment("*<@42>* (`⩾ 10`) — *atk*\n **Succès** — `[14]`", "neu", display)
		).toBe("*<@42>* (`⩾ 10`) — *neu*\n **Succès** — `[14]`");
	});
});

describe("templateAuthor", () => {
	const template =
		"**{{stat}}** *{{comment}}*\n**{{verdict}}** ⟵ ` {{total}} `\n↪ {{player}}";

	it("reads the author on its template line, not in the comment", () => {
		const content = "**Force** *<@222>*\n**Succès** ⟵ ` 17 `\n↪ <@111>";
		expect(templateAuthor(content, template)).toBe("111");
	});

	it("takes the last author line when the comment comes first", () => {
		const content = "*attaque\n↪ <@222>*\n**Succès** ⟵ ` 17 `\n↪ <@111>";
		expect(templateAuthor(content, template)).toBe("111");
	});

	it("reads a character link and a name with its mention", () => {
		expect(
			templateAuthor("[Aria](https://discord.com/users/5) • x", "{{name}} • {{time}}")
		).toBe("5");
		expect(templateAuthor("*x* — **__Aria__** (<@6>)", "{{comment}} — {{name}}")).toBe(
			"6"
		);
	});

	it("reads names holding brackets", () => {
		const content = "**__Bob (le grand)__** (<@6>) • x\n *<@222>*";
		expect(templateAuthor(content, "{{name}} • {{time}}\n *{{comment}}*")).toBe("6");
		const link = "[Zed [x]](https://discord.com/users/7) — <@222>";
		expect(templateAuthor(link, "{{character}} — {{comment}}")).toBe("7");
	});

	it("is undefined when no line matches", () => {
		expect(templateAuthor("*<@222>*", template)).toBeUndefined();
	});
});

describe("template patterns on long lines", () => {
	const line = "- lorem ".repeat(150);
	it.each([
		"{{time}} {{stat}} {{comment}} **{{verdict}}** `{{total}}`",
		"{{time}} - {{stat}} - {{comment}} - **{{verdict}}** `{{total}}`",
	])("reads %s without backtracking", (template) => {
		const start = performance.now();
		templateLinePattern(template, "verdict", false, true)?.exec(line);
		templateAuthor(line, template.replace("{{comment}}", "{{player}}"));
		expect(performance.now() - start).toBeLessThan(200);
	});
});
