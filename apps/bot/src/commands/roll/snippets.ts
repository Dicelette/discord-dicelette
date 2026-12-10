import type { EClient } from "@dicelette/client";
import {
	createStatVariables,
	DETECT_CRITICAL,
	findBestRecord,
	generateStatsDice,
	generateStatsVariables,
	inlineStatVariables,
	MIN_THRESHOLD_MATCH,
	type StatVariables,
} from "@dicelette/core";
import {
	extractRollOptions,
	getInteractionContext as getLangAndConfig,
	getSettingsAutoComplete,
	getSortOrder,
	getUserSettings,
	macroOptions,
	resolveUserAttributes,
} from "@dicelette/helpers";
import { t } from "@dicelette/localization";
import {
	composeRollBase,
	extractAndMergeComments,
	getCriticalFromDice,
	getExpression,
	parseOpposition,
	skillCustomCritical,
} from "@dicelette/parse_result";
import type { RollOptions } from "@dicelette/types";
import { CHARACTER_DETECTION, DICE_COMPILED_PATTERNS } from "@dicelette/utils";
import * as Djs from "discord.js";
import { getCritical, rollWithInteraction } from "utils";

export default {
	async autocomplete(interaction: Djs.AutocompleteInteraction, client: EClient) {
		const choices = getSettingsAutoComplete(interaction, client, "snippets");
		await interaction.respond(choices);
	},
	data: (macroOptions(new Djs.SlashCommandBuilder(), false) as Djs.SlashCommandBuilder)
		.setNames("common.snippets")
		.setContexts(
			Djs.InteractionContextType.Guild,
			Djs.InteractionContextType.BotDM,
			Djs.InteractionContextType.PrivateChannel
		)
		.setIntegrationTypes(
			Djs.ApplicationIntegrationType.GuildInstall,
			Djs.ApplicationIntegrationType.UserInstall
		)
		.setDescriptions("snippets.description"),
	async execute(interaction: Djs.ChatInputCommandInteraction, client: EClient) {
		const { ul } = getLangAndConfig(client, interaction);
		const userId = interaction.user.id;
		const guildId = interaction.guild?.id;
		const optMacro = interaction.options.getString(t("common.name"), true);
		const macroName = optMacro.standardize();
		const userSettings = getUserSettings(client, guildId, userId);
		const snippets = userSettings?.snippets ?? {};
		const resolvedAttributes = resolveUserAttributes(userSettings?.attributes);
		const attributes = resolvedAttributes.ok ? resolvedAttributes.value : undefined;
		const variables = attributes ? createStatVariables(attributes) : undefined;
		const { expression, threshold, oppositionVal, comments, customCritical } =
			extractRollOptions(interaction.options as Djs.CommandInteractionOptionResolver, ul);
		const sortOrder = getSortOrder(client, guildId, userId);
		const userComments =
			comments ?? interaction.options.getString(t("common.comments")) ?? undefined;
		let dice = snippets[macroName];
		if (!dice) {
			const bestMatch = findBestRecord(snippets, macroName, MIN_THRESHOLD_MATCH);
			if (bestMatch) dice = snippets[bestMatch];
		}
		if (!dice) {
			const text = ul("userSettings.snippets.delete.notFound", { name: optMacro });
			await interaction.reply({ content: text, flags: Djs.MessageFlags.Ephemeral });
			return;
		}
		let charOptions: undefined | string;
		if (dice.match(CHARACTER_DETECTION)) {
			charOptions = dice.match(CHARACTER_DETECTION)![1];
			dice = dice.replace(CHARACTER_DETECTION, "").trim();
		}

		const expr = getExpression(
			dice,
			expression,
			attributes,
			undefined,
			undefined,
			userSettings?.ignoreNotfound
		);
		dice = expr.dice;
		const expressionStr = expr.expressionStr;

		// Special case: shared dice notation with & and ; (multi-roll formula)
		if (dice.includes("&") && dice.includes(";")) {
			// A `#` glued to the dice is a matching-set size (`cs#2`), not a comment
			const commentStart = /\s#/;
			if (userComments)
				dice = commentStart.test(dice)
					? `${dice} ${userComments}`
					: `${dice} # ${userComments}`;
			const hashIndex = dice.search(commentStart) + 1;
			if (hashIndex) {
				const before = dice.slice(0, hashIndex).trimEnd();
				const after = dice.slice(hashIndex);
				dice = `${withStats(before, attributes, variables)} ${after}`.trim();
			} else dice = withStats(dice, attributes, variables);

			const rCCShared = getCriticalFromDice(dice, ul);
			dice = dice.replace(DETECT_CRITICAL, "").trim();
			// Use shared getThreshold (now imported from utils/dice_compose)
			const composed = composeRollBase(
				dice,
				threshold,
				DICE_COMPILED_PATTERNS.COMPARATOR,
				attributes,
				undefined,
				"",
				"",
				variables
			);

			const diceBasedCriticalsShared = skillCustomCritical(
				rCCShared,
				attributes,
				undefined,
				sortOrder
			);
			const {
				criticalsFromDice: serverMergedCriticalsShared,
				serverData: serverDataShared,
			} = await getCritical(
				client,
				ul,
				inlineStatVariables(composed.roll, variables),
				interaction.guild ?? undefined,
				undefined,
				diceBasedCriticalsShared,
				sortOrder
			);
			const mergedCustomCriticalShared = customCritical
				? Object.assign({}, serverMergedCriticalsShared ?? {}, customCritical)
				: serverMergedCriticalsShared;
			const opts: RollOptions = {
				comment: composed.comment,
				critical: customCritical ? undefined : serverDataShared?.critical,
				criticalOverrides: customCritical,
				customCritical: mergedCustomCriticalShared,
				user: interaction.user,
				variables,
			};
			await rollWithInteraction(interaction, composed.roll, client, opts);
			return;
		}

		// Standard case: single roll formula
		const { cleanedDice: diceWithoutComments, mergedComments } = extractAndMergeComments(
			dice,
			userComments
		);
		let processedDice = withStats(diceWithoutComments, attributes, variables);
		const rCC = getCriticalFromDice(processedDice, ul);

		const targetValue = DICE_COMPILED_PATTERNS.TARGET_VALUE.exec(processedDice);
		if (targetValue?.groups) {
			const isDouble = DICE_COMPILED_PATTERNS.DOUBLE_TARGET.exec(processedDice);
			const { dice, comments } = targetValue.groups;
			if (isDouble?.groups?.dice) processedDice = dice.trim();
			else processedDice = `{${dice.trim()}}`;
			if (comments && comments.length > 0) processedDice += ` # ${comments.trim()}`;
		}
		// Use shared composeRollBase for dice composition
		const composed = composeRollBase(
			processedDice,
			threshold,
			DICE_COMPILED_PATTERNS.COMPARATOR,
			attributes,
			undefined,
			expressionStr,
			mergedComments ?? "",
			variables
		);

		const opposition = oppositionVal
			? parseOpposition(
					oppositionVal,
					composed.comparatorEvaluated,
					attributes,
					undefined,
					sortOrder
				)
			: undefined;

		const diceBasedCriticals = skillCustomCritical(rCC, attributes, undefined, sortOrder);
		const { criticalsFromDice: serverMergedCriticals, serverData } = await getCritical(
			client,
			ul,
			inlineStatVariables(composed.roll, variables),
			interaction.guild ?? undefined,
			undefined,
			diceBasedCriticals,
			sortOrder
		);
		const mergedCustomCritical = customCritical
			? Object.assign({}, serverMergedCriticals ?? {}, customCritical)
			: serverMergedCriticals;
		const opts: RollOptions = {
			charName: charOptions,
			comment: composed.comment,
			critical: customCritical ? undefined : serverData?.critical,
			criticalOverrides: customCritical,
			customCritical: mergedCustomCritical,
			opposition,
			user: interaction.user,
			variables,
		};
		await rollWithInteraction(interaction, composed.roll, client, opts);
	},
};

function withStats(
	dice: string,
	attributes?: Record<string, number>,
	variables?: StatVariables
) {
	if (variables) return generateStatsVariables(dice, variables, MIN_THRESHOLD_MATCH);
	return generateStatsDice(dice, attributes, MIN_THRESHOLD_MATCH);
}
