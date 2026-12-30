import type { EClient } from "@dicelette/client";
import { DiceTypeError, REMOVER_PATTERN } from "@dicelette/core";
import {
	fetchChannel,
	getGuildContext,
	getUserSettings,
	resolveCustomFormula,
} from "@dicelette/helpers";
import { ln } from "@dicelette/localization";
import {
	applySemiDirectCustomFormula,
	getExpression,
	isNotADice,
	isRolling,
	parseComparator,
	replaceStatsInDiceFormula,
	rollCustomCriticalsFromDice,
} from "@dicelette/parse_result";
import {
	allValuesUndefined,
	CHARACTER_DETECTION,
	DICE_PATTERNS,
	formatErrorLog,
	logger,
} from "@dicelette/utils";
import { getCharFromText, getUserFromMessage, resolveStatsNames } from "database";
import * as Djs from "discord.js";
import {
	handleCommentEditReply,
	handleRollResult,
	notifyRolledUser,
	saveCount,
	stripOOC,
} from "messages";
import { getCritical } from "utils";
import { triggerPity } from "../commands";
import { isApiError, sendErrorToDM } from "./on_error";

export default (client: EClient): void => {
	client.on("messageCreate", async (message) => {
		try {
			if (message.channel.type === Djs.ChannelType.DM) return;
			if (!message.guild) return;
			// Single Enmap read instead of 4 path-based reads: each .get(id, path) runs
			// a separate SQL SELECT + JSON parse on the Enmap-backed store.
			const guildSettings = client.settings.get(message.guild.id);
			const userLang =
				client.guildLocale?.get(message.guild.id) ??
				guildSettings?.lang ??
				message.guild.preferredLocale ??
				Djs.Locale.EnglishUS;
			const ul = ln(userLang);

			if (!message.author.bot && message.reference?.messageId) {
				const editedComment = await handleCommentEditReply(message, client, ul);
				if (editedComment) {
					await message.delete();
					return;
				}
			}

			if (message.author.bot && message.author.id === client.user?.id)
				return saveCount(message, client.criticalCount, message.guild.id, client);
			let content = message.content;
			if (isNotADice(message.content)) return await stripOOC(message, client, ul);
			let author = message.author;
			// Lets a moderator roll for another member by @mentioning them in the message.
			if (message.member?.permissions.has(Djs.PermissionFlagsBits.ManageRoles)) {
				if (message.mentions.users.size > 0) {
					author = message.mentions.users.first()!;
					content = content.replaceAll(`<@${author.id}>`, "").trim();
					if (isNotADice(content)) return await stripOOC(message, client, ul);
				}
			}

			const bracketRollMatch = content.match(DICE_PATTERNS.BRACKET_ROLL);
			const charDetectionSource = bracketRollMatch ? bracketRollMatch[1] : content;

			let firstChara: string | undefined;
			if (content.match(REMOVER_PATTERN.STAT_MATCHER))
				firstChara = await getCharFromText(client, message.guild.id, author.id, content);
			if (firstChara) {
				const charMatch = charDetectionSource.match(CHARACTER_DETECTION);
				if (charMatch) content = content.replace(charMatch[0], "").trim();
			}
			const data = await getUserFromMessage(client, author.id, message, firstChara, {
				attributes: true,
				skipNotFound: true,
			});
			const userData = data?.userData;
			let charName = data?.charName ?? firstChara;

			if (!charName) {
				const charMatch = charDetectionSource.match(CHARACTER_DETECTION);
				if (charMatch) {
					charName = charMatch[1];
					content = content.replace(charMatch[0], "").trim();
				}
			}
			const ctx = getGuildContext(client, message.guild.id);
			const statsName = resolveStatsNames(userData, ctx?.templateID?.statsName);
			const pityNb = client.criticalCount.get(message.guild.id, author.id)?.consecutive
				?.failure;
			const pityThreshold = guildSettings?.pity || undefined;
			const pity = triggerPity(pityThreshold, pityNb);
			const disableCompare = guildSettings?.disableCompare || undefined;
			const sortOrder = guildSettings?.sortOrder || undefined;
			const userSettingsData = getUserSettings(client, message.guild.id, author.id);
			const customFormula = resolveCustomFormula(guildSettings, userSettingsData) ?? "$";
			// Free-text rolls have no "expression" option, so getExpression() is called with a hardcoded "0".
			content = getExpression(content, "0").dice;
			const rawContent = content;
			content = applySemiDirectCustomFormula(content, customFormula);
			const isRoll = isRolling(
				content,
				userData,
				statsName,
				pity,
				disableCompare,
				sortOrder,
				ul,
				userSettingsData?.ignoreNotfound,
				guildSettings?.sortPool
			);

			if (!isRoll || allValuesUndefined(isRoll))
				return await stripOOC(message, client, ul);
			const { result, detectRoll, infoRoll, statsPerSegment } = isRoll;
			const deleteInput = !detectRoll && !guildSettings?.keepInput;
			if (!result) return;
			// Same order as the slash commands (getExpression → resolve stats → apply the
			// custom formula): the formula's {cs:...}/{cf:...} can only be pruned to the
			// branch actually taken once $stat placeholders are real numbers.
			const contentForCritical = userData?.stats
				? applySemiDirectCustomFormula(
						replaceStatsInDiceFormula(
							rawContent,
							userData.stats,
							undefined,
							undefined,
							statsName,
							ul,
							userSettingsData?.ignoreNotfound
						).formula,
						customFormula
					)
				: content;
			const { criticalsFromDice, serverData } = await getCritical(
				client,
				ul,
				result.dice,
				message.guild,
				userData,
				rollCustomCriticalsFromDice(
					contentForCritical,
					ul,
					undefined,
					userData?.stats,
					sortOrder
				),
				sortOrder
			);

			const opposition = parseComparator(content, userData?.stats, infoRoll, sortOrder);

			const formattedInfoRoll = infoRoll
				? { name: infoRoll, standardized: infoRoll.standardize() }
				: undefined;

			const reply = await handleRollResult({
				charName,
				client,
				criticalsFromDice,
				deleteInput,
				infoRoll: formattedInfoRoll,
				lang: userLang,
				opposition,
				result,
				serverCritical: serverData?.critical,
				source: message,
				statsPerSegment,
				ul,
				user: author,
			});
			if (reply instanceof Djs.Message)
				await notifyRolledUser(client, message.author, author, reply, ul);
			return;
		} catch (e) {
			if (!message.guild) {
				void sendErrorToDM(e as Error, Djs.Locale.EnglishUS, message.author);
				return;
			}
			if (!isApiError(e) && !(e instanceof DiceTypeError)) {
				logger.fatal(e as Error);
			}
			const guildSettings = client.settings.get(message.guild.id);
			const userLang =
				guildSettings?.lang ?? message.guild.preferredLocale ?? Djs.Locale.EnglishUS;
			void sendErrorToDM(e as Error, userLang, message.author);

			const logsId = guildSettings?.logs;
			if (logsId) {
				const logs = await fetchChannel(message.guild, logsId);
				if (logs?.isSendable()) {
					await logs.send(formatErrorLog(e as Error));
				}
			}
		}
	});
};
