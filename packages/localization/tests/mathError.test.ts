import { FormulaError } from "@dicelette/core";
import * as Djs from "discord.js";
import { describe, expect, it } from "vitest";
import { lDiceError, ln } from "../index";

const mathError = (reason: string, detail?: string | number) =>
	Object.assign(new Error("raw"), { detail, name: "Math_Error", reason });

describe("math errors", () => {
	const ul = ln(Djs.Locale.French);

	it("translates a direct math error", () => {
		expect(lDiceError(mathError("disabled_function", "parse"), ul)).toBe(
			"La fonction `parse` n'est pas autorisée."
		);
	});

	it("appends the math reason to an invalid formula", () => {
		const error = new FormulaError(
			"{{x}}",
			"replaceFormulasInDice",
			mathError("undefined_symbol", "x")
		);
		expect(lDiceError(error, ul)).toBe(
			"Formule invalide : `{{x}}`\nLa valeur `x` est inconnue."
		);
	});

	it("ignores other errors", () => {
		expect(lDiceError(new Error("Unexpected end"), ul)).toBeUndefined();
	});
});
