import type { EClient } from "@dicelette/client";
import { isNumber, resolveFormulaHint, roll } from "@dicelette/core";
import { getExpression, replaceStatsInDiceFormula } from "@dicelette/parse_result";
import type { Snippets } from "@dicelette/types";
import { capitalizeBetweenPunct, logger } from "@dicelette/utils";
import type * as Djs from "discord.js";
import { getUserSettings } from "./guild_context";

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; error: string };

function formatInvalidAttributeFormulaError(name?: string, value?: string) {
	if (!name && !value) return "invalidAttributeFormula";
	return `invalidAttributeFormula:${JSON.stringify({ name, value })}`;
}

/** Single-pass split of attributes into number-only and formula-only maps. */
function buildAttributeMaps(attributes: Record<string, number | string>) {
	const numbersOnly: Record<string, number> = {};
	const formulaOnly: Record<string, string> = {};

	for (const [name, value] of Object.entries(attributes)) {
		if (typeof value === "number") {
			numbersOnly[name] = value;
		} else {
			const trimmed = value.trim();
			if (!trimmed) continue;
			if (isNumber(trimmed)) {
				numbersOnly[name] = Number(trimmed);
			} else {
				formulaOnly[name] = trimmed;
			}
		}
	}

	return { numbersOnly, formulaOnly };
}

/**
 * Resolves user attributes that may reference each other as formulas.
 */
export function resolveUserAttributes(
	attributes?: Record<string, number | string>
): ValidationResult<Record<string, number> | undefined> {
	if (!attributes) return { ok: true, value: undefined };

	const { numbersOnly, formulaOnly } = buildAttributeMaps(attributes);

	if (Object.keys(formulaOnly).length === 0) return { ok: true, value: numbersOnly };

	const computed: Record<string, number> = {};
	const sourceAttributes: Record<string, number | string> = {
		...numbersOnly,
		...formulaOnly,
	};

	for (const [name, formula] of Object.entries(formulaOnly)) {
		const resolved = resolveFormulaHint(formula, sourceAttributes);
		if (resolved.kind === "resolved") {
			computed[name] = resolved.value;
			sourceAttributes[name] = resolved.value;
			continue;
		}
		if (resolved.kind === "not-formula") {
			const numeric = Number(formula.trim());
			if (!Number.isNaN(numeric)) {
				computed[name] = numeric;
				sourceAttributes[name] = numeric;
				continue;
			}
		}
		return {
			error: formatInvalidAttributeFormulaError(name, formula),
			ok: false,
		};
	}

	return { ok: true, value: { ...numbersOnly, ...computed } };
}

export function validateAttributeEntry(
	name: string,
	value: unknown,
	existingAttributes?: Record<string, number | string>
): ValidationResult<number | string> {
	if (name.match(/-/)) return { error: "containsHyphen", ok: false };
	if (typeof value === "number") {
		if (Number.isNaN(value)) return { error: JSON.stringify(value), ok: false };
		return { ok: true, value };
	}
	if (typeof value === "string") {
		const trimmed = value.trim();
		if (!trimmed) return { error: JSON.stringify(value), ok: false };

		// Validates the formula the same way the dashboard does, using existing attributes as context.
		const hint = resolveFormulaHint(trimmed, existingAttributes ?? {});
		if (hint.kind === "resolved") {
			return { ok: true, value: trimmed };
		}
		if (hint.kind === "not-formula") {
			// Not a formula reference, try to parse as plain number
			const numeric = Number(trimmed);
			if (!Number.isNaN(numeric)) {
				return { ok: true, value: trimmed };
			}
		}
		// Either syntactically invalid formula or references undefined attributes
		return { error: JSON.stringify(value), ok: false };
	}
	return { error: JSON.stringify(value), ok: false };
}

/** Validates a dice-formula snippet against resolved user attributes (formula attributes like "strength + 2" are auto-resolved). */
export function validateSnippetEntry(
	content: unknown,
	attributes?: Record<string, number | string>,
	replaceUnknow?: string
): ValidationResult<string> {
	if (typeof content !== "string") return { error: String(content), ok: false };
	try {
		const resolvedAttributes = resolveUserAttributes(attributes);
		if (!resolvedAttributes.ok) {
			logger.error(resolvedAttributes);
			return { error: content, ok: false };
		}

		const substituted = replaceStatsInDiceFormula(
			getExpression(content, "0", resolvedAttributes.value).dice,
			resolvedAttributes.value,
			undefined,
			undefined,
			undefined,
			undefined,
			replaceUnknow
		);
		const formula = substituted.formula
			.replace(/\s*%%.*%%\s*/g, "")
			.replace(/\s*?#.*$/, "")
			.trim();
		const r = roll(formula);
		if (!r) return { error: content, ok: false };
		return { ok: true, value: content };
	} catch (e) {
		console.error(e, `Error validating snippet entry: ${content}`, content);
		return { error: content, ok: false };
	}
}

export async function processEntries<T>(
	entries: Record<string, unknown>,
	validate: (
		name: string,
		value: unknown
	) => Promise<{ ok: true; value: T } | { ok: false; error: unknown }>
) {
	const result: Record<string, T> = {};
	const errors: Record<string, string> = {};
	let count = 0;
	for (const [name, value] of Object.entries(entries)) {
		const r = await validate(name, value);
		if (r.ok) {
			result[name] = r.value;
			count += 1;
		} else {
			const err = r.error;
			errors[name] = typeof err === "string" ? err : JSON.stringify(err);
		}
	}
	return { count, errors, result };
}

export function getSettingsAutoComplete(
	interaction: Djs.AutocompleteInteraction,
	client: EClient,
	type: "snippets" | "attributes" = "snippets"
) {
	const options = interaction.options as Djs.CommandInteractionOptionResolver;
	const focused = options.getFocused(true);
	const data = getUserSettings(client, interaction.guild?.id, interaction.user.id);
	const macros: Snippets | Record<string, number | string> = data?.[type] ?? {};
	let choices: string[] = [];
	if (focused.name === "name") {
		const input = options.getString("name")?.standardize() ?? "";
		choices = Object.keys(macros).filter((macroName) => macroName.subText(input));
	}
	return choices
		.slice(0, 25)
		.map((choice) => ({ name: capitalizeBetweenPunct(choice), value: choice }));
}
