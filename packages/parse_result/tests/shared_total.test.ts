import * as Djs from "discord.js";
import { describe, expect, it } from "vitest";
import { getRoll } from "../src/dice_extractor";
import { ResultAsText } from "../src/result_as_text";

const bracketed = (dice: string) =>
	new ResultAsText(getRoll(dice), { lang: Djs.Locale.French, userId: "u" })
		.parser!.split("\n")
		.filter((line) => /[※◈]/.test(line))
		.map((line) => /` \[-?\d+\] `$/.test(line));

describe("shared segment totals", () => {
	it("are bracketed for segments rolling their own dice", () => {
		expect(bracketed("10d10!>>7;10d10!>>7;10d10!>>7")).toEqual([true, true, true]);
		expect(bracketed("1d20;2d6+3")).toEqual([true, true]);
	});

	it("stay bare for formulas without their own roll", () => {
		expect(bracketed("1d20;&+5;&+1d4;5+3")).toEqual([true, false, false, false]);
	});
});
