import type * as Djs from "discord.js";
import { describe, expect, it } from "vitest";
import { getAuthor, getTypeFromMessage } from "../src/messages";

const message = (content: string) => ({ content }) as Djs.Message;

describe("criticalcount verdicts", () => {
	it("counts the translated verdicts", () => {
		const count = getTypeFromMessage(
			message(
				"*<@1>*\n **Succès critique** — `1d20` ⟶ `[20]` = `[20] ⩾ 10`\n **Échec** — `1d20`"
			)
		);
		expect(count).toMatchObject({ criticalSuccess: 1, success: 1, failure: 1 });
	});

	it("counts the guild's custom labels", () => {
		const count = getTypeFromMessage(
			message("**__Aria__** (*<@1>*)\n **Réussi !** — `[17]`\n ◈ __Force__ — **Raté**"),
			{ labels: { success: "Réussi !", failure: "Raté" } }
		);
		expect(count).toMatchObject({ success: 1, failure: 1, criticalSuccess: 0 });
	});

	it("keeps the markdown characters of a custom label", () => {
		const count = getTypeFromMessage(message("*<@1>*\n **well_done** — `[17]`"), {
			labels: { success: "well_done" },
		});
		expect(count).toMatchObject({ success: 1 });
	});

	it("ignores the verdicts written in comments and character names", () => {
		const count = getTypeFromMessage(
			message(
				"**__Succès__** (*<@1>*)\n *Pour **Succès critique** et **Réussite***\n ***Succès***\n  **Échec** — `1d20` ⟶ `[6]` = `[6] ⩽ 30`"
			)
		);
		expect(count).toMatchObject({ criticalSuccess: 0, success: 0, failure: 1 });
	});

	it("finds the verdict from the message template", () => {
		const count = getTypeFromMessage(
			message("<@1> : Réussi ! (17)\n<@1> : Échec critique (2)"),
			{
				labels: { success: "Réussi !" },
				advanced: true,
				template: "{{player}} : {{verdict}} ({{total}})",
			}
		);
		expect(count).toMatchObject({ success: 1, failure: 1, criticalFailure: 1 });
	});

	it("finds the verdict when the text before it was dropped", () => {
		const display = {
			advanced: true,
			template:
				"{{player}} {{stat}} {{comment}} | {{verdict}} ` {{total}} ` ⟵ **{{dice}}**",
		};
		const count = getTypeFromMessage(
			message("Échec ` [4] ⩽ 10 ` ⟵ **[4]**\nattaque | Succès ` [12] ⩾ 10 ` ⟵ **[12]**"),
			display
		);
		expect(count).toMatchObject({ success: 1, failure: 1 });
	});

	it("ignores a verdict written in a comment on the verdict line", () => {
		const count = getTypeFromMessage(
			message("Pour | Succès ` [9] ` ⟵ **x** | Échec ` [4] ⩽ 10 ` ⟵ **[4]**"),
			{
				advanced: true,
				template: "{{comment}} | {{verdict}} ` {{total}} ` ⟵ **{{dice}}**",
			}
		);
		expect(count).toMatchObject({ success: 0, failure: 1 });
	});

	it("finds the author from the message template", () => {
		const display = {
			advanced: true,
			template: "*{{comment}}*\n{{verdict}}\n↪ {{player}}",
		};
		expect(getAuthor(message("*<@222>*\nSuccès\n↪ <@111>"), display)).toBe("111");
	});

	it("finds the author of a reply without mention", () => {
		const reply = {
			content: "**Succès** — `[17]`",
			mentions: { repliedUser: { id: "7" } },
		} as unknown as Djs.Message;
		expect(getAuthor(reply)).toBe("7");
		expect(getAuthor(message("*<@1>*\n**Succès**"))).toBe("1");
	});
});
