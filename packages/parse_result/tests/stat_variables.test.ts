import { describe, expect, it } from "vitest";
import { getRoll, replaceStatsInDiceFormula } from "../src/dice_extractor";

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

	it("rolls and displays the original stat name", () => {
		const { formula, variables } = replace("1d20+$dex");
		const res = getRoll(formula, false, undefined, variables);
		expect(res?.result).toMatch(/^1d20\+dextérité: \[\d+\]\+4 = \d+$/);
	});

	it("uses template names for display", () => {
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
		expect(getRoll(formula, false, undefined, variables)?.result).toMatch(
			/^1d20\+Dextérité:/
		);
	});

	it("still substitutes values without asVariables", () => {
		expect(replaceStatsInDiceFormula("1d20+$dex", stats, true).formula).toBe("1d20+4");
	});
});
