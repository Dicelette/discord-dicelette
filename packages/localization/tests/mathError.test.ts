import { FormulaError, MathError } from "@dicelette/core";
import * as Djs from "discord.js";
import { describe, expect, it } from "vitest";
import { lDiceError, ln } from "../index";

describe("math errors", () => {
	const ul = ln(Djs.Locale.French);

	it("translates a direct math error", () => {
		expect(lDiceError(new MathError("raw", "disabled_function", "parse"), ul)).toBe(
			"La fonction `parse` n'est pas autorisée."
		);
	});

	it("appends the math reason to an invalid formula", () => {
		const error = new FormulaError(
			"{{x}}",
			"replaceFormulasInDice",
			new MathError("raw", "undefined_symbol", "x")
		);
		expect(lDiceError(error, ul)).toBe(
			"Formule invalide : `{{x}}`\nLa valeur `x` est inconnue."
		);
	});

	it("ignores other errors", () => {
		expect(lDiceError(new Error("Unexpected end"), ul)).toBeUndefined();
	});
});
