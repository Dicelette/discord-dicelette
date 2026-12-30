import { type Resultat, SortOrder } from "@dicelette/core";
import * as Djs from "discord.js";
import { describe, expect, it } from "vitest";
import { getRoll, isRolling } from "../src/dice_extractor";
import { ResultAsText } from "../src/result_as_text";
import { parseComparator } from "../src/utils";

const { Ascending, Descending, None } = SortOrder;
const totals = (res?: Resultat) =>
	(res?.segments ?? res?.rolls)?.map((r) => r.total ?? 0) ?? [];
const slash = (dice: string, sort?: SortOrder, pool?: SortOrder) =>
	getRoll(dice, false, sort, undefined, pool);
const message = (dice: string, sort?: SortOrder, pool?: SortOrder) =>
	isRolling(dice, undefined, undefined, false, false, sort, undefined, undefined, pool)
		?.result;

describe.each([
	["getRoll", slash],
	["isRolling", message],
])("sortPool through %s", (_name, roll) => {
	it("orders bulk rolls apart from the dice order", () => {
		const values = totals(roll("8#1d100", Ascending, Descending));
		expect(values).toHaveLength(8);
		expect(values).toEqual([...values].sort((a, b) => b - a));
	});

	it("orders shared segments after the main roll, or keeps the notation order with none", () => {
		const dice = "1d20;&+5;&-5;&+50";
		const offsets = (pool?: SortOrder) => {
			const values = totals(roll(dice, Ascending, pool));
			return values.map((v) => v - Math.min(...values));
		};
		expect(offsets(None)).toEqual([5, 10, 0, 55]);
		expect(offsets(Descending)).toEqual([5, 55, 10, 0]);
		expect(offsets()).toEqual([5, 0, 10, 55]);
	});
});

describe("sorted shared segments", () => {
	const lines = (dice: string, original = dice, stats?: string[]) =>
		new ResultAsText(
			slash(dice, undefined, Descending),
			{ lang: Djs.Locale.French, userId: "u" },
			undefined,
			undefined,
			undefined,
			undefined,
			parseComparator(original),
			stats
		)
			.parser!.split("\n")
			.map((line) => line.trim())
			.filter(Boolean);

	it("keep their stat and comment", () => {
		const [first, second, third] = lines("[main]1d20;[low]&-5;[high]&+50", undefined, [
			"Force",
			"Sagesse",
			"Charisme",
		]);
		expect(first).toMatch(/__Force__.*__main__|__main__.*__Force__/);
		expect(second).toMatch(/__Charisme__.*__high__|__high__.*__Charisme__/);
		expect(third).toMatch(/__Sagesse__.*__low__|__low__.*__Sagesse__/);
	});

	it("keep their own opposition", () => {
		const [main, first, second] = lines("1d20;&+30;&+50>=20", "1d20;&+30;&+50>=20>=40");
		expect(main).not.toContain("40");
		expect(first).toContain("40");
		expect(second).not.toMatch(/⩾|≥|>=/);
	});
});
