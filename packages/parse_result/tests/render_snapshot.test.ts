import { type ComparedValue, type CustomCritical, roll } from "@dicelette/core";
import * as Djs from "discord.js";
import { MersenneTwister19937 } from "random-js";
import { describe, expect, it } from "vitest";
import { ResultAsText } from "../src/result_as_text";

type Case = {
	dice: string;
	critical?: { failure?: number; success?: number };
	customCritical?: Record<string, CustomCritical>;
	opposition?: ComparedValue;
	charName?: string;
	infoRoll?: { name: string; standardized: string };
	statsPerSegment?: string[];
	pity?: boolean;
	seed?: number;
};

const crit = { failure: 1, success: 20 };
const custom: Record<string, CustomCritical> = {
	Exploit: { affectSkill: false, onNaturalDice: false, sign: ">=", value: "18" },
};
const natural: Record<string, CustomCritical> = {
	Nat: { affectSkill: false, onNaturalDice: true, sign: "==", value: "20" },
};
const info = { name: "Force", standardized: "force" };

const CASES: Case[] = [
	{ dice: "1d20+3" },
	{ dice: "2d6kh1" },
	{ dice: "1d(10+5)" },
	{ dice: "1d20>=10", critical: crit },
	{ dice: "1d100<=45+40", infoRoll: { name: "Vitalité × Combat", standardized: "x" } },
	{ dice: "1d20>=1d10+5" },
	{ dice: "2d20kh1>=12", critical: crit },
	{ dice: "1d20>=10", customCritical: custom },
	{ dice: "1d20>=10", opposition: { sign: ">=", value: 15 } },
	{ dice: "1d20>=10", customCritical: custom, opposition: { sign: ">=", value: 15 } },
	{ dice: "1d20>=10", pity: true },
	{ dice: "1d20+3>=10", charName: "aria", infoRoll: info },
	{ dice: "1d20==10" },
	{ dice: "3#1d20>=10" },
	{ dice: "3#1d20" },
	{ dice: "{2d6>=4}" },
	{ dice: "4d6!>5" },
	{ dice: "1d20+3>=10;&+2" },
	{ dice: "1d100;&<=50" },
	{ dice: "1d20;&+1d6" },
	{ dice: "1d20 # attaque;&+2 [dégâts]" },
	{ dice: "1d100;&<=50", statsPerSegment: ["Force", "Dextérité"] },
	{ dice: "(1d20);&+5" },
	{ dice: "((d20)>=15)?(2d6):(0)" },
	{ dice: "1d20 # un commentaire" },
	{ dice: "1d20>=10", opposition: { sign: ">=", value: 15 }, seed: 3 },
	{ dice: "1d20>=10", opposition: { sign: ">=", value: 15 }, seed: 1 },
	{ dice: "1d20>=10", customCritical: custom, seed: 3 },
	{
		dice: "1d20>=10",
		customCritical: custom,
		opposition: { sign: ">=", value: 15 },
		seed: 3,
	},
	{ dice: "1d20>=10", customCritical: { ...natural, ...custom }, seed: 22 },
	{ dice: "1d20>=10", customCritical: natural, seed: 5 },
	{ dice: "3#1d20>=10", customCritical: custom, seed: 5 },
	{ dice: "4d6!>>4;&+1" },
	{ dice: "4d6!>>4" },
	{ dice: "1d20sa;&+1;&+5;&-30" },
	{ dice: "1d20sd;&+1;&+5;&-30" },
	{ dice: "1d20-20;&+5" },
];

const data = { lang: Djs.Locale.French, userId: "42", dice: "" };

describe("rendering snapshot (seeded engine)", () => {
	it.each(CASES.map((c, i) => [i, c] as const))("case %i", (_i, c) => {
		const engine = MersenneTwister19937.seed(c.seed ?? 1234);
		const res = roll(c.dice, engine, c.pity);
		const text = new ResultAsText(
			res,
			{ ...data, dice: c.dice },
			c.critical,
			c.charName,
			c.infoRoll,
			c.customCritical,
			c.opposition,
			c.statsPerSegment
		);
		expect({
			dice: c.dice,
			output: text.output,
			message: text.onMessageSend(undefined, "42"),
		}).toMatchSnapshot();
	});
});
