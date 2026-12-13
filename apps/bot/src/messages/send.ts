import { fetchChannel } from "@dicelette/helpers";
import { createUrl, type ResultAsText } from "@dicelette/parse_result";
import { DEFAULT_DELETE_AFTER, type Settings, type Translation } from "@dicelette/types";
import { logger } from "@dicelette/utils";
import * as Djs from "discord.js";
import { embedError, findMessageBefore, threadToSend } from "messages";

export async function sendLogs(
	message: string,
	guild: Djs.Guild,
	db: Settings,
	allowMentions?: boolean,
	channel = db.get(guild.id, "logs")
): Promise<boolean> {
	try {
		if (!channel) return false;
		const channelToSend = await fetchChannel(guild, channel);
		if (!channelToSend?.isSendable()) return false;
		const allowedMentions = allowMentions ? undefined : {};
		await channelToSend.send({ allowedMentions, content: message });
		return true;
	} catch (error) {
		logger.warn(error as Error);
		return false;
	}
}
/** Replies with an ephemeral error embed. */
export async function replyEphemeralError(
	interaction: Djs.CommandInteraction | Djs.ModalSubmitInteraction,
	errorText: string,
	ul: Translation,
	cause?: string
): Promise<Djs.Message | Djs.InteractionResponse> {
	return interaction.botReply({
		embeds: [embedError(errorText, ul, cause)],
		flags: Djs.MessageFlags.Ephemeral,
	});
}

/** Deletes a message after `time` ms (no-op if zero); errors are handled silently. */
export async function deleteAfter(
	message: Djs.InteractionResponse | Djs.Message,
	time: number
): Promise<void> {
	if (time === 0) return;

	setTimeout(async () => {
		try {
			await message.delete();
		} catch (error) {
			logger.warn(error as Error);
			// Can't delete message, probably because the message was already deleted; ignoring the error.
		}
	}, time);
}

export function displayOldAndNewStats(
	oldStats?: Djs.APIEmbedField[],
	newStats?: Djs.APIEmbedField[]
) {
	let stats = "";
	let removed = 0;
	let added = 0;
	let changed = 0;
	if (oldStats && newStats) {
		for (const field of oldStats) {
			const name = field.name.toLowerCase();
			const newField = newStats.find((f) => f.name.toLowerCase() === name);
			if (!newField) {
				stats += `- ~~${field.name}: ${field.value}~~\n`;
				removed++;
				continue;
			}
			if (field.value === newField.value) continue;
			stats += `- ${field.name}: ${field.value} ⇒ ${newField.value}\n`;
			changed++;
		}
		//verify if there is new stats
		for (const field of newStats) {
			const name = field.name.toLowerCase();
			if (!oldStats.find((f) => f.name.toLowerCase() === name)) {
				stats += `- ${field.name}: 0 ⇒ ${field.value}\n`;
				added++;
			}
		}
	}
	return { added, changed, removed, stats };
}

export async function sendResult(
	interaction: Djs.CommandInteraction,
	result: Partial<{
		roll: ResultAsText;
		expression: string;
	}>,
	settings: Settings,
	ul: Translation,
	user: Djs.User = interaction.user,
	hide?: boolean | null,
	skipConfigHide = false
) {
	const channel = interaction.channel as
		| null
		| Djs.DMChannel
		| Djs.TextChannel
		| Djs.PrivateThreadChannel
		| Djs.PublicThreadChannel;

	const disableThread = interaction.guild
		? settings.get(interaction.guild.id, "disableThread")
		: undefined;
	let rollChannel = interaction.guild
		? settings.get(interaction.guild.id, "rollChannel")
		: undefined;
	const hideResultConfig = interaction.guild
		? (settings.get(interaction.guild.id, "hiddenRoll") as string | boolean | undefined)
		: undefined;
	const hidden = !skipConfigHide ? hide && hideResultConfig : hide;
	let isHidden: undefined | string;
	const allowedMentions = { users: user ? [user.id] : [] };
	const output = result.roll?.defaultMessage() ?? result.expression;
	if (hidden && output) {
		if (typeof hideResultConfig === "string") {
			//send to another channel ;
			rollChannel = hideResultConfig;
			isHidden = hideResultConfig;
		} else if (typeof hideResultConfig === "boolean") {
			return await interaction.botReply({
				allowedMentions,
				content: output,
				flags: Djs.MessageFlags.Ephemeral,
			});
		}
	}
	if (!channel) {
		return await interaction.reply({
			allowedMentions,
			content: output,
			flags: hidden ? Djs.MessageFlags.Ephemeral : undefined,
		});
	}
	if (
		channel.isDMBased() ||
		channel.name.decode().startsWith("🎲") ||
		disableThread ||
		rollChannel === channel.id
	) {
		return await interaction.botReply({
			allowedMentions,
			content: output,
			flags: hidden ? Djs.MessageFlags.Ephemeral : undefined,
		});
	}

	if (interaction.guild) {
		const thread = await threadToSend(
			settings,
			interaction.channel as Djs.TextChannel,
			ul,
			isHidden
		);
		if (!thread) return;
		const forwarded = await thread.send("_ _");
		const linkToLog = settings.get(interaction.guild!.id, "linkToLogs");
		const logUrl = linkToLog ? forwarded.url : undefined;
		const outputWithUrl =
			result.roll?.logUrl(logUrl)?.result ??
			`${result.expression}${createUrl(ul, undefined, logUrl)}`;
		const replyInteraction = await interaction.botReply({
			allowedMentions,
			content: outputWithUrl,
			flags: hidden ? Djs.MessageFlags.Ephemeral : undefined,
		});
		const anchor = settings.get(interaction.guild!.id, "context");
		const dbTime = settings.get(interaction.guild!.id, "deleteAfter");
		const timer = dbTime ?? DEFAULT_DELETE_AFTER;
		let messageId: string | undefined;
		if (anchor && !channel.isDMBased()) {
			messageId = replyInteraction.id;
			if (timer && timer > 0) {
				const messageBefore = await findMessageBefore(
					channel,
					replyInteraction,
					interaction.client
				);
				if (messageBefore) messageId = messageBefore.id;
			}
			const ctx = {
				channelId: channel.id,
				guildId: interaction.guild!.id,
				messageId,
			};
			const res =
				result.roll?.context(ctx).result ?? `${result.expression}${createUrl(ul, ctx)}`;
			await forwarded.edit(res);
		} else await forwarded.edit(output as string);
		if (!disableThread) await deleteAfter(replyInteraction, timer);
	}
}
