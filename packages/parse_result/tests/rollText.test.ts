import { type CustomCritical, naturalDice } from "@dicelette/core";
import * as Djs from "discord.js";
import { describe, expect, it } from "vitest";
import { rollCustomCritical } from "../src/custom_critical";
import { getRoll } from "../src/dice_extractor";
import type { Server } from "../src/interfaces";
import { ResultAsText } from "../src/result_as_text";
import { dieValues, rollUntil } from "./helpers";

const DATA: Server = {
	lang: Djs.Locale.EnglishUS,
	userId: "mara__li",
};

describe("roll", () => {
	it("simple roll with 1d20", () => {
		const rollIng = getRoll("1d20");
		expect(rollIng?.total).toBeLessThanOrEqual(20);
	});
	it("A result within a simple roll", () => {
		const dice = getRoll("1d20+6d2");
		const res = new ResultAsText(dice, DATA).parser;
		expect(res).toContain("d20");
	});
	it("A result with a roll + custom success", () => {
		const customCritical: CustomCritical = {
			onNaturalDice: false,
			sign: ">",
			value: "1d8+{{round($/2)}}+force",
		};
		const dice = getRoll("1d20+6d2");
		const res = new ResultAsText(
			dice,
			DATA,
			{ failure: 1, success: 20 },
			"test",
			undefined,
			{ t: customCritical }
		).parser;
		expect(res).toContain("d20");
	});
});

describe("custom critical roll", () => {
	const customCritical: CustomCritical = {
		onNaturalDice: false,
		sign: "<=",
		value: "round($/2)+1d8",
	};
	it("replace the value with the stats", () => {
		const result = rollCustomCritical({ test: customCritical }, 6);
		expect(result?.test.dice?.originalDice).toBe("round(6/2)+1d8");
	});
	it("replace the value with the stats with name", () => {
		const userStats = { test: 6 };
		const statValue = 5;
		const customCritical: CustomCritical = {
			onNaturalDice: false,
			sign: "<",
			value: "round($/2)+test",
		};
		const result = rollCustomCritical({ test: customCritical }, statValue, userStats);
		expect(result?.test.dice?.originalDice).toBe("round(5/2)+6");
	});
	it("should display the name of critical roll", () => {
		const result = rollUntil("1d20>3", (r) => (r.total ?? 0) <= 4);
		const critical = rollCustomCritical({ test: customCritical }, 6);
		const res = new ResultAsText(
			result,
			DATA,
			{ failure: 1, success: 20 },
			undefined,
			undefined,
			critical
		);
		const text = res.onMessageSend(undefined, "0189390243676422144");
		expect(text).toContain("test");
	});
	it("should display dynamic dice notation with parentheses", () => {
		const result = rollUntil("1d(8+5)");
		const res = new ResultAsText(result, DATA);
		const text = res.onMessageSend(undefined, "0189390243676422144");
		expect(text).toMatch(/`?1d\(8\+5\)`?\s*\|\s*`?1d13`?/);
		expect(text).toContain(`[${result.total}]`);
	});
});

describe("shared roll with statsPerSegment", () => {
	it("should display stat names next to symbols for shared rolls", () => {
		// 1d100+$dext;&+$force with dext=40 and force=5
		const result = rollUntil("1d100+40;&+5");

		const statsPerSegment = ["Dext", "Force"];
		const res = new ResultAsText(
			result,
			DATA,
			undefined,
			undefined,
			{ name: "Dext", standardized: "dext" },
			undefined,
			undefined,
			statsPerSegment
		);
		const text = res.defaultMessage();
		// Should contain stat names next to symbols
		expect(text).toContain("__Dext__");
		expect(text).toContain("__Force__");
		// Should not display global infoRoll at the top
		expect(text).not.toContain("[__Dext__]");
	});

	it("should handle dynamic dice in shared rolls with comparison", () => {
		// Simulating the result of: 1d(55+5);&+2>5
		// This should show:
		// - First segment: `1d(55+5)`: 1d60 ⟶ [28] = [28]
		// - Second segment: **Success** — 1d60+2 ⟶ [28]+2 = [30] ⩾ 5
		const result = rollUntil("1d(55+5);&+2>5");

		const res = new ResultAsText(result, DATA);
		const text = res.onMessageSend();

		// Should contain dynamic dice notation in first segment
		expect(text).toContain("1d(55+5)");
		expect(text).toContain("1d60");

		// Should contain success/failure symbols
		expect(text).toMatch(/[※◈]/);
		expect(text).toContain("**");

		// Should NOT repeat the dynamic dice notation in the second segment
		const dynamicDiceCount = text.match(/1d\(55\+5\)/g)?.length || 0;
		expect(dynamicDiceCount).toBe(1); // Should appear only once
	});

	it("should display success on ※ line and no success on ◈ formula line for shared rolls with comparison", () => {
		// 1d100<=60;&+5[coucou] — comparison on first segment only
		// Result from core: "※ 1d100: [5] = 5;◈ __coucou__ — [1d100]+5: [5]+5 = 10"
		const result = rollUntil("1d100<=60;&+5 [coucou]");

		const res = new ResultAsText(result, DATA);
		const text = res.defaultMessage();

		// No compare hint in header
		expect(text).not.toMatch(/\(`[<>⩽⩾]=?\s*60`\)/);
		// ※ line should include success/failure
		expect(text).toMatch(/※.*\*\*(Success|Failure|Succès|Échec)\*\*/);
		// ◈ formula line should NOT include success/failure
		const lines = text.split("\n").filter((l) => l.trim().length > 0);
		const formulaLine = lines.find((l) => l.includes("◈"));
		expect(formulaLine).toBeDefined();
		expect(formulaLine).not.toMatch(/\*\*(Success|Failure|Succès|Échec)\*\*/);
		// ◈ line should show plain total, not a comparison
		expect(formulaLine).not.toMatch(/[⩽⩾<>]=?\s*60/);
	});

	it("should not display compare hint in header for shared rolls with comparison (onMessageSend)", () => {
		const result = rollUntil("1d100<=60;&+5 [coucou]");

		const res = new ResultAsText(result, DATA);
		const text = res.onMessageSend(undefined, "189390243676422144");

		expect(text).not.toMatch(/\(`[⩽⩾<=>\s]*60`\)/);
		expect(text).toMatch(/※.*\*\*(Success|Failure|Succès|Échec)\*\*/);
	});

	it("should display stat name on ◈ formula line in compare path (no ⚐ marker)", () => {
		// Reproduces: 1d100<=$dext+$prec;&+[$dext+$prec] where the ◈ segment has no comparison
		// In the compare() path, ⚐ markers are never added, so hasSharedSymbol is true for ◈ lines.
		// The stat name must still be injected.
		const result = rollUntil("1d100<=60;&+60");

		const statsPerSegment = ["Dext × Prec", "Dext × Prec"];
		const res = new ResultAsText(
			result,
			DATA,
			undefined,
			undefined,
			undefined,
			undefined,
			undefined,
			statsPerSegment
		);
		const text = res.defaultMessage();

		const lines = text.split("\n").filter((l) => l.trim().length > 0);
		const formulaLine = lines.find((l) => l.includes("◈"));
		expect(formulaLine).toBeDefined();
		expect(formulaLine).toContain("__Dext × Prec__");
	});

	it("should not display stat names for non-shared rolls", () => {
		const result = rollUntil("1d100+40");

		const res = new ResultAsText(result, DATA, undefined, undefined, {
			name: "Dext",
			standardized: "dext",
		});
		const text = res.defaultMessage();
		// Should display global infoRoll at the top
		expect(text).toContain("[__Dext__]");
	});
});

describe("interaction formatting with infoRoll", () => {
	it("should preserve # in channel mentions inside comments", () => {
		const result = { ...rollUntil("1d20"), comment: "coucou <#1226300738599256165>" };

		const res = new ResultAsText(result, DATA);
		const text = res.defaultMessage();

		expect(text).toContain("*coucou <#1226300738599256165>*");
	});

	it("should have newline after infoRoll when used as interaction without comment", () => {
		const result = rollUntil("1d45");

		// Simulate interaction by passing true to parse (via constructor)
		const res = new ResultAsText(result, DATA, undefined, undefined, {
			name: "Dextérité",
			standardized: "dexterite",
		});
		const text = res.defaultMessage();

		// Should have the infoRoll
		expect(text).toContain("[__Dextérité__]");
		// Should have a newline after infoRoll before dice (with possible blank line)
		expect(text).toMatch(/\[__Dextérité__\]\s*\n\s*`1d45`/);
	});

	it("should have newline after infoRoll when used as interaction with comment", () => {
		const result = { ...rollUntil("1d45"), comment: "cc" };

		const res = new ResultAsText(result, DATA, undefined, undefined, {
			name: "Dextérité",
			standardized: "dexterite",
		});
		const text = res.defaultMessage();

		// Should have the infoRoll
		expect(text).toContain("[__Dextérité__]");
		// Should have the comment
		expect(text).toContain("*cc*");
		// infoRoll and comment should be on same line, then newline before dice
		expect(text).toMatch(/\[__Dextérité__\]\s+\*cc\*\n/);
	});

	it("should format correctly when used via onMessageSend", () => {
		const result = rollUntil("1d45");

		const res = new ResultAsText(result, DATA, undefined, "Laureen", {
			name: "Dextérité",
			standardized: "dexterite",
		});
		const messageText = res.onMessageSend(undefined, "189390243676422144");

		// Should have the infoRoll with newline after it
		expect(messageText).toMatch(/\[__Dextérité__\]\s*\n\s*`1d45`/);
	});
});

describe("bulk comparison rolls", () => {
	it("counts exploding successes on every roll", () => {
		const dice = "3#4d6!>>4";
		const result = rollUntil(dice);
		const text = new ResultAsText(result, {
			lang: Djs.Locale.EnglishUS,
			userId: "123",
			dice,
		}).output;
		const lines = text.split("\n").filter((line) => line.includes("⟶"));
		const successes = result.rolls?.map(
			(rolled) => naturalDice(rolled).filter((die) => die > 4).length
		);

		expect(lines).toHaveLength(3);
		expect(lines.every((line) => line.includes("`4d6!>>4`"))).toBe(true);
		expect(lines.map((line) => Number(/\[(\d+)\] `$/.exec(line)?.[1]))).toEqual(
			successes
		);
	});

	it("should not propagate critical status across bulk results", () => {
		const result = rollUntil("4#d5>2", (r) => {
			const values = dieValues(r);
			return values.includes(1) && values.includes(2) && values.some((v) => v > 2);
		});

		const res = new ResultAsText(result, DATA, { success: 1 });
		const text = res.defaultMessage();
		const lines = text
			.split("\n")
			.map((l) => l.trim())
			.filter((l) => l.length > 0)
			.slice(1); // remove header line

		const expected = (v: number) =>
			v === 1 ? "**Critical success**" : v > 2 ? "**Success**" : "**Failure**";
		dieValues(result).forEach((v, i) => {
			expect(lines[i]).toContain(expected(v));
		});
	});

	it("should keep base comparison in header for bulk rolls with custom critical", () => {
		// Test case: 5#d100<=60 with a success critical at natural 96+
		const result = rollUntil("5#d100<=60", (r) => dieValues(r).includes(96));

		const customCritical: CustomCritical = {
			onNaturalDice: true,
			sign: ">=",
			value: "96",
		};

		const res = new ResultAsText(result, DATA, undefined, undefined, undefined, {
			success: customCritical,
		});
		const text = res.defaultMessage();

		// Should display the base comparison (<= 60) in header, not the critical comparison (>= 96)
		expect(text).toMatch(/\(`[<>⩽⩾]=?\s*60`\)/);
		expect(text).not.toMatch(/\(`[<>⩽⩾]=?\s*96`\)/);
	});

	it("should keep base comparison for bulk rolls in onMessageSend", () => {
		// Test case: 5#d100<=60 with a success critical at natural 96+
		const result = rollUntil("5#d100<=60", (r) => dieValues(r).includes(96));

		const customCritical: CustomCritical = {
			onNaturalDice: true,
			sign: ">=",
			value: "96",
		};

		const res = new ResultAsText(result, DATA, undefined, undefined, undefined, {
			success: customCritical,
		});
		const text = res.onMessageSend(undefined, "189390243676422144");

		// Should display the base comparison (<= 60) in header, not the critical comparison (>= 96)
		expect(text).toMatch(/\(`[⩽⩾<=>\s]*60`\)/);
		expect(text).not.toMatch(/\(`[⩽⩾<=>\s]*96`\)/);
	});

	it("should put the first result on its own line after infoRoll for bulk rolls (onMessageSend)", () => {
		// Regression test: the infoRoll header line was missing its trailing newline
		// for bulk/shared rolls, so the first result stuck to "[__Combat__]" instead
		// of starting on a new line like the rest of the results.
		const result = rollUntil("10#d100<=40");

		const res = new ResultAsText(result, DATA, undefined, "Charles", {
			name: "Combat",
			standardized: "combat",
		});
		const text = res.onMessageSend(undefined, "189390243676422144");

		const infoLine = text.split("\n").find((l) => l.includes("[__Combat__]"));
		// The infoRoll line must stand alone, not carry the first result inline with it
		expect(infoLine?.trim()).toBe("[__Combat__]");
		expect(text).toMatch(
			/\[__Combat__\]\s*\n\s*.*\*\*(Success|Failure|Succès|Échec)\*\*/
		);
	});

	it("should keep the comment on the same line as infoRoll for bulk rolls (onMessageSend)", () => {
		// Regression test: fixing the missing newline above must not force a break
		// between "[__Combat__]" and a comment — the comment stays on that line,
		// and only the dice results move to their own (indented) lines below it.
		const result = { ...rollUntil("10#d100<=90"), comment: "cc" };

		const res = new ResultAsText(result, DATA, undefined, "Charles", {
			name: "Combat",
			standardized: "combat",
		});
		const text = res.onMessageSend(undefined, "189390243676422144");

		const infoLine = text.split("\n").find((l) => l.includes("[__Combat__]"));
		expect(infoLine?.trim()).toBe("[__Combat__] *cc*");
		// Dice results should still be on their own separate lines
		expect(text).toMatch(
			/\[__Combat__\]\s+\*cc\*\n\s*.*\*\*(Success|Failure|Succès|Échec)\*\*/
		);
	});

	it("should display custom critical comparison in bulk roll result lines", () => {
		// Test case: 5#d100<=60 with a success critical at natural 98
		const result = rollUntil(
			"5#d100<=60",
			(r) => dieValues(r).includes(98) && dieValues(r).some((v) => v !== 98)
		);

		const customCritical: CustomCritical = {
			onNaturalDice: true,
			sign: ">=",
			value: "98",
		};

		const res = new ResultAsText(result, DATA, undefined, undefined, undefined, {
			success: customCritical,
		});
		const text = res.defaultMessage();

		// The critical result line (98) should display the custom critical comparison (>= 98)
		// instead of the base comparison (<= 60)
		expect(text).toMatch(/\[98\]\s+[⩾>=]*\s*98/);
		// Check that the base comparison (60) also appears for other results
		const other = dieValues(result).find((v) => v !== 98);
		expect(text).toMatch(new RegExp(`\\[${other}\\]\\s+[⩾⩽<>=]*\\s*60`));
	});

	it("should keep base comparison for non-bulk rolls with custom critical", () => {
		// Test case: 1d100<=50 with a success critical at natural 96
		const result = rollUntil("1d100<=50", (r) => r.total === 96);

		const customCritical: CustomCritical = {
			onNaturalDice: true,
			sign: ">=",
			value: "96",
		};

		const res = new ResultAsText(result, DATA, undefined, undefined, undefined, {
			success: customCritical,
		});
		const text = res.defaultMessage();

		// For non-bulk rolls, the critical comparison should be in the header (not the base comparison)
		expect(text).toMatch(/\(`[⩾>=]*\s*96`\)/);
		// And the result line should show the base comparison
		expect(text).toMatch(/\[96\]\s+[⩾>=]*\s*50/);
	});
});

describe("shared roll without comment newline handling", () => {
	it("counts exploding successes on every segment", () => {
		const dice = "4d6!>>4;4d6!>>2;4d6!>>4";
		const result = rollUntil(dice);
		const text = new ResultAsText(result, {
			lang: Djs.Locale.EnglishUS,
			userId: "123",
			dice,
		}).output;
		const lines = text.split("\n").filter((line) => line.includes("⟶"));

		expect(lines).toHaveLength(3);
		dice.split(";").forEach((notation, i) => {
			const min = Number(notation.at(-1));
			const roll = result.segments?.[i].roll;
			const successes = roll && naturalDice(roll).filter((die) => die > min).length;
			expect(lines[i]).toContain(`\`${notation}\` ⟶ \`[`);
			expect(Number(/(\d+)\]? `$/.exec(lines[i])?.[1])).toBe(successes);
		});
	});

	it("should not add an empty line for shared roll interactions without comment", () => {
		const result = rollUntil("1d6;&>100");

		const res = new ResultAsText(result, DATA, undefined, undefined, {
			name: "Force",
			standardized: "force",
		});
		const text = res.defaultMessage();

		expect(text).not.toMatch(/\[__Force__\]\s*\n\s*\n/);
		expect(text).toMatch(/\[__Force__\]\s*\n\s*[※◈]/);
	});

	it("should not add an empty line for shared roll defaults without comment", () => {
		const result = rollUntil("1d6;&>100");

		const res = new ResultAsText(result, DATA);
		const text = res.defaultMessage();

		expect(text).not.toMatch(/\n\s*\n\s*[※◈]/);
		expect(text).toMatch(/[※◈]/);
	});
});

describe("comparison against 0", () => {
	// A `1dX` roll can never be ≤ 0 nor < 0, so every comparison against 0 is flagged as
	// `trivial` by the core parser — which must not be confused with an unreadable comparator.
	const zeroComparisons = ["1d20>=0", "1d20>0", "1d20==0", "1d20<=0", "1d20<0"];
	for (const dice of zeroComparisons) {
		it(`should accept ${dice}`, () => {
			const result = getRoll(dice);
			expect(result?.compare?.value).toBe(0);
			const res = new ResultAsText(result, DATA).parser;
			// The comparison is rendered instead of blowing up on an "unreadable comparator"
			expect(res).toContain(" 0`");
			expect(res).toMatch(/Success|Failure/);
		});
	}

	it("should accept a comparator expression that evaluates to 0", () => {
		for (const dice of ["1d20>=0*1", "1d20>=(0)", "1d20>={{0}}"]) {
			const res = new ResultAsText(getRoll(dice), DATA).parser;
			expect(res).toMatch(/Success|Failure/);
		}
	});

	it("should still reject a comparator that cannot be read", () => {
		expect(() => new ResultAsText(getRoll("1d100<=abc"), DATA)).toThrow();
		expect(() => new ResultAsText(getRoll("1d100<={{}}"), DATA)).toThrow();
	});
});

describe("results without roll trees", () => {
	it("renders core's text as is, with verdicts", () => {
		const res = new ResultAsText(
			{
				compare: { sign: ">", value: 100 },
				dice: "1d6;&>100",
				result: "※ 1d6: [3] = 3;✕ [1d6]>100: [3]>100 = 3>100;◈ [1d6]+1: [3]+1 = 4",
				total: 3,
			},
			DATA
		);
		const lines = res.onMessageSend(undefined, "42").split("\n").slice(1);
		expect(lines.map((l) => l.trim())).toEqual([
			"※ **Failure** — 1d6 ⟶ [3] = 3",
			"◈ **Failure** — [1d6]>100 ⟶ [3]>100 = 3>100",
			"◈ [1d6]+1 ⟶ [3]+1 = 4",
		]);
	});
});
