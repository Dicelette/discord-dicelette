import type { EClient } from "@dicelette/client";
import {
	createStatVariables,
	evaluate,
	generateStatsDice,
	generateStatsVariables,
	isNumber,
	MIN_THRESHOLD_MATCH,
	replaceUnknown,
	type SortOrder,
} from "@dicelette/core";
import {
	autoCompleteCharacters,
	calcOptions,
	getGuildContext,
	getSortOrder,
	getUserSettings,
	resolveUserAttributes,
} from "@dicelette/helpers";
import { lDiceError, ln, t } from "@dicelette/localization";
import { asciiSign, getRoll, goodSignToAscii, timestamp } from "@dicelette/parse_result";
import { EMOJI_MATH, type Translation, type UserData } from "@dicelette/types";
import { capitalizeBetweenPunct, logger } from "@dicelette/utils";
import { getRightValue, getStatistics, resolveStatsNames } from "database";
import * as Djs from "discord.js";
import { embedError, sendResult } from "messages";
import "@dicelette/discord_ext";

export async function autocompleteCalc(
	interaction: Djs.AutocompleteInteraction,
	client: EClient
) {
	const filter = autoCompleteCharacters(interaction, client, false) ?? [];
	const sign = autoFocuseSign(interaction);
	if (sign) return await interaction.respond(sign);
	const transform = autofocusTransform(interaction, interaction.locale);
	if (transform) return await interaction.respond(transform);
	return await interaction.respond(
		filter.map((result) => ({
			name: capitalizeBetweenPunct(result.capitalize()),
			value: result,
		}))
	);
}

export const calc = {
	async autocomplete(interaction: Djs.AutocompleteInteraction, client: EClient) {
		return await autocompleteCalc(interaction, client);
	},
	data: (calcOptions(new Djs.SlashCommandBuilder()) as Djs.SlashCommandBuilder)
		.setNames("calc.title")
		.setContexts(Djs.InteractionContextType.Guild)
		.setIntegrationTypes(Djs.ApplicationIntegrationType.GuildInstall)
		.setDescriptions("calc.description")
		.setDefaultMemberPermissions(0),
	async execute(interaction: Djs.ChatInputCommandInteraction, client: EClient) {
		if (!interaction.guild || !interaction.channel) return;
		const { userStatistique, options, ul, optionChar } =
			(await getStatistics(interaction, client)) ?? {};
		if (!userStatistique || !ul || !options) return;
		return await calculate(
			options,
			ul,
			interaction,
			client,
			userStatistique,
			optionChar,
			undefined,
			interaction.user,
			true
		);
	},
};

export function autofocusTransform(
	interaction: Djs.AutocompleteInteraction,
	lang: Djs.Locale
) {
	const options = interaction.options as Djs.CommandInteractionOptionResolver;
	const focused = options.getFocused(true);
	const ul = ln(lang);
	if (focused.name === t("calc.transform.title")) {
		const keys = ["abs", "ceil", "floor", "round", "sqrt", "square"];
		return keys
			.map((k) => ({
				// biome-ignore lint/suspicious/noExplicitAny: calc.transform.* keys are valid at runtime for the fixed set of transform functions
				name: ul(`calc.transform.${k}` as any) as string,
				value: k,
			}))
			.filter(({ name }) => name.toLowerCase().includes(focused.value.toLowerCase()));
	}
	return;
}

export function autoFocuseSign(interaction: Djs.AutocompleteInteraction) {
	const options = interaction.options as Djs.CommandInteractionOptionResolver;
	const focused = options.getFocused(true);
	if (focused.name === t("calc.sign.title")) {
		const signs = [
			"+",
			"-",
			"*",
			"/",
			"%",
			"^",
			"<",
			">",
			"⩽ (<=)",
			"⩾ (>=)",
			"= (==)",
			"≠ (!=)",
		].filter((sign) => sign.includes(focused.value));
		return signs.map((sign) => ({
			name: sign,
			value: reverseSign(sign),
		}));
	}
	return;
}

function reverseSign(sign: string) {
	switch (sign) {
		case "⩽ (<=)":
			return "<=";
		case "⩾ (>=)":
			return ">=";
		case "≠ (!=)":
			return "!=";
		case "= (==)":
			return "==";
		default:
			return sign;
	}
}

/** Rolls with stats as library variables; `formula` keeps the values for plain math. */
function rollWithStats(
	formula: string,
	sort?: SortOrder,
	stats?: Record<string, number>,
	statsNames?: string[],
	dollarValue?: string,
	sortPool?: SortOrder
) {
	const withValues =
		stats || dollarValue
			? generateStatsDice(formula, stats, MIN_THRESHOLD_MATCH, dollarValue)
			: formula;
	if (!stats)
		return {
			formula: withValues,
			roll: getRoll(withValues, undefined, sort, undefined, sortPool),
		};
	const variables = createStatVariables(stats, statsNames);
	const dice = generateStatsVariables(
		formula,
		variables,
		MIN_THRESHOLD_MATCH,
		dollarValue
	);
	return {
		formula: withValues,
		roll: getRoll(dice, undefined, sort, variables, sortPool),
	};
}

/** Evaluates a math/comparison expression against user statistics (with dice rolls and optional transforms),
 * sending the formatted result or an error embed on invalid signs/evaluation failures. */
export async function calculate(
	options: Djs.CommandInteractionOptionResolver,
	ul: Translation,
	interaction: Djs.CommandInteraction,
	client: EClient,
	userStatistique?: UserData,
	optionChar?: string,
	hide?: boolean | null,
	user: Djs.User = interaction.user,
	isCalc = false
) {
	let formula = options
		.getString(t("common.expression"), true)
		.replace(/^([><]=?|==|!=|[+*/%^])/, "");

	let originalFormula = formula;
	let totalFormula = formula;
	const sortResult = getSortOrder(client, interaction.guildId, interaction.user.id);
	const sortPool = getSortOrder(
		client,
		interaction.guildId,
		interaction.user.id,
		"sortPool"
	);
	let attributes = userStatistique?.stats;
	const userSettings = getUserSettings(client, interaction.guildId, interaction.user.id);
	if (!attributes) {
		const resolvedAttributes = resolveUserAttributes(userSettings?.attributes);
		attributes = resolvedAttributes.ok ? resolvedAttributes.value : undefined;
	}

	let statInfo:
		| {
				value: number | undefined;
				stat: string;
				name: string;
		  }
		| undefined;
	let needFormat = true;
	const statsNames = interaction.guild
		? resolveStatsNames(
				userStatistique,
				getGuildContext(client, interaction.guild.id)?.templateID?.statsName
			)
		: undefined;
	if (userStatistique && isCalc) {
		const sign = options.getString(t("calc.sign.title"), true);
		if (sign === "-" && formula.match(/^-/)) formula = formula.replace(/^-/, "");
		if (!sign.match(/^([><]=?|==|!=|[+\-*/%^])$/)) {
			const embed = embedError(ul("error.sign", { sign }), ul);
			return await interaction.reply({
				embeds: [embed],
				flags: hide ? Djs.MessageFlags.Ephemeral : undefined,
			});
		}
		statInfo = {
			name: options.getString(t("common.statistic"), true),
			stat: options.getString(t("common.statistic"), true).standardize(),
			value: undefined,
		};
		const rightValue = getRightValue(
			userStatistique,
			statInfo.stat,
			ul,
			client,
			interaction.guild!,
			optionChar,
			statInfo.name
		);
		if (!rightValue) return;
		statInfo.value = rightValue.userStat;
		statInfo.name = rightValue.statistic;
		statInfo.stat = rightValue.standardizedStatistic;
		const withStats = rollWithStats(
			formula,
			sortResult,
			userStatistique.stats,
			statsNames,
			`${statInfo.value}`,
			sortPool
		);
		let formulaWithStats = withStats.formula;
		const isRoll = withStats.roll;
		originalFormula = `${statInfo.value}${sign}(${formula})`;
		if (isNumber(formula)) originalFormula = `${statInfo.value}${sign}${formula}`;
		if (isRoll?.total != null) {
			formulaWithStats = isRoll.total.toString();
			originalFormula = `${statInfo.value}${sign}(${formula}) → ${statInfo.value}${sign}(${isRoll.result})`;
		}
		totalFormula = `${statInfo.value}${sign}(${formulaWithStats})`;
		if (isNumber(formulaWithStats))
			totalFormula = `${statInfo.value}${sign}${formulaWithStats}`;
	} else {
		const withStats = rollWithStats(
			formula,
			sortResult,
			attributes,
			statsNames,
			undefined,
			sortPool
		);
		formula = withStats.formula;
		const isRoll = withStats.roll;
		if (isRoll?.total != null) {
			originalFormula = isRoll.result;
			totalFormula = isRoll.total.toString();
			needFormat = false;
		} else totalFormula = formula;
	}
	const replacer = userSettings?.ignoreNotfound;
	if (replacer) totalFormula = replaceUnknown(totalFormula, replacer);
	const comments = options.getString(t("common.comments")) ?? undefined;
	try {
		const result = evaluate(totalFormula);
		const transform = options.getString(t("calc.transform.title")) ?? undefined;
		const header = infoUserCalc(
			interaction.guild
				? (client.settings.get(interaction.guild.id, "timestamp") ?? false)
				: false,
			{
				ul,
				userId: interaction.user.id,
			},
			statInfo?.name,
			comments,
			optionChar
		);

		const msg = needFormat
			? formatFormula(ul, totalFormula, `${result}`, originalFormula, transform)
			: formatDiceResult(originalFormula);
		const toSend = `${header}\n${msg}`;
		return await sendResult(
			interaction,
			{ expression: toSend },
			client.settings,
			ul,
			user,
			hide,
			true
		);
	} catch (error) {
		const message = lDiceError(error as Error, ul) ?? (error as Error).message;
		const embed = embedError(message || ul("error.calc"), ul);
		await interaction.reply({
			embeds: [embed],
			flags: hide ? Djs.MessageFlags.Ephemeral : undefined,
		});
		logger.warn(error as Error);
	}
}

function formatDiceResult(input: string) {
	const [expressionPart, resultPartRaw] = input.split(":").map((s) => s.trim());
	const [rolls, total] = resultPartRaw.split("=").map((s) => s.trim());
	return `  \`${expressionPart}\` → \`${rolls}\` = \`${total}\``;
}

function infoUserCalc(
	time: boolean,
	data: { userId: string; ul: Translation },
	stat?: string,
	comments?: string,
	charName?: string
) {
	let mentionUser = `<@${data.userId}>`;
	const titleCharName = `__**${charName?.capitalize()}**__`;
	mentionUser = charName ? `${titleCharName} (${mentionUser})` : mentionUser;
	let user = mentionUser;
	if (time) user += `${timestamp(time)}`;
	if (user.trim().length > 0) user += "\n";
	return `${user}${EMOJI_MATH}[__${stat ? stat.capitalize() : data.ul("math.result")}__]${comments ? ` *${comments}*` : ""}`;
}

function multipleTransform(transform: string, res: string) {
	const regex = /(?<exp1>\w+)\(?(?<exp2>\w+)?\(?\)?\)?/;
	const match = regex.exec(transform);
	if (!match) return `${transform}(${res})`;
	const exp1 = match.groups?.exp1;
	const exp2 = match.groups?.exp2;
	if (exp1 && !exp2) return `${exp1}(${res})`;
	if (exp1 && exp2) return `${exp1}(${exp2}(${res}))`;
	return `${transform}(${res})`;
}

function formatFormula(
	ul: Translation,
	formula: string,
	resultat: string,
	originalFormula: string,
	transform?: string
) {
	const sign = originalFormula.match(/(!=|==|>=|<=)/g);
	if (sign) {
		originalFormula = originalFormula.replace(sign[0], asciiSign(sign[0]));
		formula = formula.replace(sign[0], asciiSign(sign[0]));
	}

	let res = `  \`${originalFormula}\` → \`${formula}\``;
	if (originalFormula === formula) res = `  \`${formula}\``;
	if (isNumber(resultat)) {
		if (transform) {
			const formatted = multipleTransform(transform, resultat);
			const transformValue = evaluate(formatted);
			return `${res} → \`${formatted}\` = \`${transformValue}\``;
		}
		return `${res} = \`${resultat}\``;
	}
	if (resultat.toLowerCase() === "false") {
		if (sign) formula = formula.replace(asciiSign(sign[0]), goodSignToAscii(sign[0]));
		return `  ${ul("common.false")}${ul("common.space")}: \`${originalFormula}\` → \`${formula}\``;
	}
	if (resultat.toLowerCase() === "true")
		return `  ${ul("common.true")}${ul("common.space")}: ${res.trimStart()}`;
}
