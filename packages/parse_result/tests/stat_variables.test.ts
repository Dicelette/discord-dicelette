import { createStatVariables, naturalDice } from "@dicelette/core";
import * as Djs from "discord.js";
import { describe, expect, it } from "vitest";
import { composeRollBase } from "../src/compose_roll";
import { getRoll, isRolling, replaceStatsInDiceFormula } from "../src/dice_extractor";
import { ResultAsText } from "../src/result_as_text";

const stats = { force: 3, dextérité: 4, sagesse: 12 };
const replace = (dice: string) =>
	replaceStatsInDiceFormula(
		dice,
		stats,
		true,
		false,
		undefined,
		undefined,
		undefined,
		true
	);

describe("stats as dice-roller variables", () => {
	it("keeps resolved stats as variables", () => {
		const res = replace("1d20+$dex");
		expect(res.formula).toBe("1d20+$dexterite");
		expect(res.infoRoll).toBe("Dextérité");
		expect(res.variables?.data).toEqual({ force: 3, dexterite: 4, sagesse: 12 });
	});

	it("inlines values in comparisons and criticals", () => {
		expect(replace("1d20+$force>=$sag").formula).toBe("1d20+$force>=12");
		expect(replace("1d20+$force{cs:>=$sag}").formula).toBe("1d20+$force{cs:>=12}");
	});

	it("rolls and displays values in the notation", () => {
		const { formula, variables } = replace("1d20+$dex");
		const res = getRoll(formula, false, undefined, variables);
		expect(res?.result).toMatch(/^1d20\+4: \[\d+\]\+4 = \d+$/);
	});

	it("still substitutes values without asVariables", () => {
		expect(replaceStatsInDiceFormula("1d20+$dex", stats, true).formula).toBe("1d20+4");
	});

	it("renders the final message through the Discord presenter", () => {
		const { formula, variables } = replaceStatsInDiceFormula(
			"1d20+$dex",
			stats,
			true,
			false,
			["Force", "Dextérité", "Sagesse"],
			undefined,
			undefined,
			true
		);
		const text = new ResultAsText(getRoll(formula, false, undefined, variables), {
			lang: Djs.Locale.French,
			userId: "u",
		}).parser;
		expect(text).toMatch(/^ `1d20\+4` ⟶ `\[\d+\]\+4` = ` \[\d+\] `$/);
	});
});

describe("natural criticals from the roll tree", () => {
	const data = { lang: Djs.Locale.French, userId: "u" };

	it("detects a critical on a kept die of an advantage roll", () => {
		let res = getRoll("2d4kh1>=1");
		while (!res?.rolls || !naturalDice(res.rolls[0]).includes(4))
			res = getRoll("2d4kh1>=1");
		expect(new ResultAsText(res, data, { success: 4 }).parser).toContain("critique");
	});

	it("ignores a dropped die", () => {
		let res = getRoll("2d4kh1>=1");
		while (
			!res?.rolls ||
			naturalDice(res.rolls[0]).includes(1) ||
			!res.result.includes("1d")
		)
			res = getRoll("2d4kh1>=1");
		expect(new ResultAsText(res, data, { failure: 1 }).parser).not.toContain("critique");
	});
});

describe("composed rolls with variables", () => {
	it("keeps stats as variables and inlines the comparator", () => {
		const stats = { force: 3, dexterite: 12 };
		const variables = createStatVariables(stats, ["Force", "Dextérité"]);
		const composed = composeRollBase(
			"1d20+force>=$dex",
			undefined,
			/(?<sign>[><=!]+)(?<comparator>.+)/,
			stats,
			undefined,
			"",
			"",
			variables
		);
		expect(composed.roll).toBe("1d20+$force>=12");
		expect(getRoll(composed.roll, undefined, undefined, variables)?.result).toMatch(
			/^1d20\+3: \[\d+\]\+3 = \d+/
		);
	});
});

describe("single equal comparison", () => {
	it("renders 1d20=10 without a mathjs error", () => {
		const res = getRoll("1d20=10");
		const text = new ResultAsText(res, { lang: Djs.Locale.French, userId: "u" }).parser;
		const success = res?.total === 10;
		expect(text).toContain(success ? "**Succès**" : "**Échec**");
	});
});

describe("shared roll without a main comparison", () => {
	it("doesn't compare the main roll to its segments' comparison", () => {
		const text = new ResultAsText(getRoll("1d100;&<=50"), {
			lang: Djs.Locale.French,
			userId: "u",
		}).parser;
		const [main, segment] = text.split("\n").map((line) => line.trim());
		expect(main).toMatch(/^※ `1d100` ⟶ `\[\d+\]` = ` \[\d+\] `$/);
		expect(segment).toMatch(/^◈ \*\*(Succès|Échec)\*\* — `\[1d100\]` ⟶/);
	});
});

describe("pool compare points in messages", () => {
	it("rolls chained compare points with stats in functions", () => {
		const userData = { stats: { pool: 5, tracker: 3 }, template: {} };
		const res = isRolling(
			"(max($pool-$tracker,0))d10>=8+(min($pool,$tracker))d10>=8 # test",
			userData,
			["pool", "tracker"]
		)?.result;
		expect(res?.compare).toBeUndefined();
		expect(res?.result).toMatch(/^\(max\(5-3,0\)\)d10>=8\+\(min\(5,3\)\)d10>=8: /);
		expect(res?.comment).toBe("test");
	});

	it("keeps the library modifiers after a compare point", () => {
		const res = isRolling("4d10>=6=10:2#2")?.result;
		expect(res?.compare).toBeUndefined();
		expect(res?.dice).toBe("4d10>=6=10:2#2");
	});
});
