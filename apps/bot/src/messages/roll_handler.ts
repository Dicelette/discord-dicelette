import type { EClient } from "@dicelette/client";
import type { ComparedValue, Critical, CustomCritical, Resultat } from "@dicelette/core";
import { ResultAsText } from "@dicelette/parse_result";
import {
	DEFAULT_DELETE_AFTER,
	type DiscordTextChannel,
	type Settings,
	type Translation,
} from "@dicelette/types";
import { COMPILED_COMMENTS, logger, ROLL_MENTION_PATTERN } from "@dicelette/utils";
import * as Djs from "discord.js";
import { deleteAfter, findMessageBefore, sendLogs, threadToSend } from "messages";
import { createCacheKey } from "../commands";

interface RollHandlerOptions {
	/** Result of the dice roll */
	result: Resultat;
	/** Language for messages */
	lang: Djs.Locale;
	/** Translation function */
	ul: Translation;
	/** If true and source is an interaction, reply ephemerally */
	hideResult?: boolean;
	/** Server critical settings (simple success/failure thresholds) */
	serverCritical?: Critical;
	/** Character name */
	charName?: string;
	/** Additional info about the roll */
	infoRoll?: { name: string; standardized: string } | string;
	/** Custom criticals from dice formula */
	criticalsFromDice?: Record<string, CustomCritical>;
	/** Opposition/comparator data */
	opposition?: ComparedValue;
	/** Should delete the original message */
	deleteInput?: boolean;
	/** Original message or interaction */
	source: Djs.Message | Djs.CommandInteraction;
	/** Bot client */
	client: EClient;
	/** User who initiated the roll (defaults to message/interaction author) */
	user?: Djs.User;
	/** Link to logs message URL */
	logUrl?: string;
	/** Stats names per segment for shared rolls (e.g., ['Dext', 'Force'] for `1d100+$dext;&+$force`) */
	statsPerSegment?: string[];
}

const TRIVIAL_CACHE_TTL_MS = 300_000;
const TRIVIAL_CACHE_MAX_SIZE = Math.max(
	1,
	Number.parseInt(process.env.TRIVIAL_CACHE_MAX_SIZE ?? "5000", 10) || 5000
);

function setTrivialCacheEntry(client: EClient, cacheKey: string): void {
	const existingTimeout = client.trivialCacheTimeouts.get(cacheKey);
	if (existingTimeout) {
		clearTimeout(existingTimeout);
		client.trivialCacheTimeouts.delete(cacheKey);
	}

	if (!client.trivialCache.has(cacheKey)) {
		while (client.trivialCache.size >= TRIVIAL_CACHE_MAX_SIZE) {
			const oldestKey = client.trivialCache.values().next().value as string | undefined;
			if (!oldestKey) break;
			client.trivialCache.delete(oldestKey);
			const timeout = client.trivialCacheTimeouts.get(oldestKey);
			if (timeout) {
				clearTimeout(timeout);
				client.trivialCacheTimeouts.delete(oldestKey);
			}
		}
		client.trivialCache.add(cacheKey);
	}

	const timeoutId = setTimeout(() => {
		client.trivialCache.delete(cacheKey);
		client.trivialCacheTimeouts.delete(cacheKey);
	}, TRIVIAL_CACHE_TTL_MS);
	client.trivialCacheTimeouts.set(cacheKey, timeoutId);
}

/** Sends a roll result to the right destination (direct reply, channel reply, or thread), handling caching, log links, and cleanup timers. */
export async function handleRollResult(
	opts: RollHandlerOptions
): Promise<Djs.Message | Djs.InteractionResponse | undefined> {
	const {
		result,
		lang,
		ul,
		hideResult,
		serverCritical,
		charName,
		infoRoll,
		criticalsFromDice,
		opposition,
		deleteInput = false,
		source,
		client,
		user,
		logUrl,
		statsPerSegment,
	} = opts;

	const author = user ?? (source instanceof Djs.Message ? source.author : source.user);
	// A server with the bot always uses its own display; the player's applies elsewhere (account install, DMs).
	const rollDisplay = source.guild
		? client.settings.get(source.guild.id, "rollDisplay")
		: client.userPreferences.get(author.id)?.rollDisplay;
	const resultAsText = new ResultAsText(
		result,
		{ lang, config: { rollDisplay } },
		serverCritical,
		charName,
		typeof infoRoll === "string"
			? { name: infoRoll, standardized: infoRoll.standardize() }
			: infoRoll,
		criticalsFromDice,
		opposition,
		statsPerSegment
	);
	resultAsText.requireAuthor = !!source.guild;

	const enableCache = source.guild
		? client.settings.get(source.guild.id, "pity")
		: undefined;

	if ((result.compare?.trivial === true || result?.trivial === true) && enableCache) {
		logger.trace("Caching trivial comparison for message", result.compare);
		// Generate a cache key based on the source and author, without relying on messageId
		const guild = source.guildId ? source.guild : null;
		if (guild) {
			const { cacheKey } = createCacheKey(source, author.id);
			setTrivialCacheEntry(client, cacheKey);
		}
	}

	const parser = resultAsText.parser;
	if (!parser) return;

	const guild = source instanceof Djs.Message ? source.guild : source.guild;
	// If we're in DM (no guild), just reply directly without guild/thread handling
	if (!guild) {
		return await replyToSource(
			source,
			resultAsText,
			author.id,
			logUrl,
			deleteInput,
			hideResult,
			client.settings
		);
	}

	const channel =
		source instanceof Djs.Message
			? source.channel
			: (source.channel as Djs.TextChannel | null);
	if (!channel) return;
	// Allow direct messages; only block deprecated GroupDM channels
	if (channel.type === Djs.ChannelType.GroupDM) return;

	const channelName = "name" in channel ? (channel.name ?? "") : "";
	const isRollChannel =
		client.settings.get(guild.id, "rollChannel") === channel.id ||
		channelName.decode().startsWith("🎲");

	const disableThread = client.settings.get(guild.id, "disableThread") === true;

	// Simple reply in roll channel or when threads are disabled
	if (isRollChannel || disableThread) {
		const reply = await replyToSource(
			source,
			resultAsText,
			author.id,
			logUrl,
			deleteInput,
			hideResult,
			client.settings
		);
		if (deleteInput && source instanceof Djs.Message) await source.delete();
		return reply;
	}

	// Complex flow: thread + context
	const useContext = client.settings.get(guild.id, "context");
	let messageId = source instanceof Djs.Message ? source.id : "";

	if (deleteInput && useContext && source instanceof Djs.Message) {
		const messageBefore = await findMessageBefore(
			channel as DiscordTextChannel,
			source,
			client
		);
		if (messageBefore) messageId = messageBefore.id;
	}

	const context = useContext
		? {
				channelId: channel.id,
				guildId: guild.id,
				messageId,
			}
		: undefined;

	// Ensure we're not in a DM before using threadToSend
	if (channel.type === Djs.ChannelType.DM) {
		// Fallback to simple reply for DM (shouldn't happen since we checked guild above)
		return await replyToSource(
			source,
			resultAsText,
			author.id,
			logUrl,
			deleteInput,
			hideResult,
			client.settings
		);
	}

	const msgWithContext = resultAsText.onMessageSend(context, author.id);
	const linkToLogs = client.settings.get(guild.id, "linkToLogs");
	const deleteTimer =
		client.settings.get(guild.id, "deleteAfter") ?? DEFAULT_DELETE_AFTER;

	// Reply to user first, then find thread in background
	const reply = await replyToSource(
		source,
		resultAsText,
		author.id,
		undefined,
		deleteInput,
		hideResult,
		client.settings
	);

	// Find thread and create empty message in background
	const thread = await threadToSend(
		client.settings,
		channel as Exclude<typeof channel, Djs.PartialGroupDMChannel | Djs.DMChannel>,
		ul
	);
	if (!thread) return;
	const msgToEdit = await thread.send("_ _");

	// All remaining operations in background: edit thread, update reply with URL, apply timers
	Promise.all([
		msgToEdit.edit(msgWithContext),
		linkToLogs
			? (async () => {
					const idMessage = msgToEdit.url;
					const contentWithUrl = resultAsText.onMessageSend(
						idMessage,
						shownAuthor(source, author.id, deleteInput, resultAsText)
					);
					if (source instanceof Djs.CommandInteraction) {
						await source.editReply({
							allowedMentions: { repliedUser: true },
							content: contentWithUrl,
						});
					} else if (reply instanceof Djs.Message) {
						await reply.edit({
							allowedMentions: { repliedUser: true },
							content: contentWithUrl,
						});
					}
				})()
			: Promise.resolve(),
		deleteAfter(reply, deleteTimer),
		deleteInput && source instanceof Djs.Message ? source.delete() : Promise.resolve(),
	]).catch(() => {
		// Silently fail for background operations
	});

	return reply;
}

/** Author mentioned in a direct reply: left out when the display allows it and the reply already shows them,
 * unless the text mentions someone else, who would then be read as the author. */
function shownAuthor(
	source: Djs.Message | Djs.CommandInteraction,
	authorId: string,
	deleteInput: boolean,
	resultAsText: ResultAsText
) {
	const replied =
		source instanceof Djs.Message ? !deleteInput && source.author.id : source.user.id;
	const hide =
		resultAsText.rollDisplay?.hideReplyMention &&
		replied === authorId &&
		!ROLL_MENTION_PATTERN.test(resultAsText.onMessageSend());
	return hide ? undefined : authorId;
}

/** Sends the rendered roll result to the source (Message or CommandInteraction): components-v2 for 2-4k chars,
 * a file attachment + summary line above 4k, ephemeral if `hideResult`, or a new message if `deleteInput`. */
async function replyToSource(
	source: Djs.Message | Djs.CommandInteraction,
	resultAsText: ResultAsText,
	authorId: string,
	idMessage?: string,
	deleteInput = false,
	hideResult?: boolean,
	settings?: Settings
): Promise<Djs.Message | Djs.InteractionResponse> {
	if (resultAsText.resultat?.pityLogs && source.guild && settings) {
		const { ul } = resultAsText;
		logger.trace(ul("pity.logs.title", { nb: resultAsText.resultat.pityLogs }));
		await sendLogs(
			ul("pity.logs.title", { nb: resultAsText.resultat.pityLogs }),
			source.guild,
			settings
		);
	}
	const content: string | undefined = resultAsText.onMessageSend(
		idMessage,
		shownAuthor(source, authorId, deleteInput, resultAsText)
	);
	const replyOptions: Djs.MessageCreateOptions = {
		allowedMentions: { repliedUser: true },
		content,
	};
	// biome-ignore lint/suspicious/noExplicitAny: too complicated typing
	const flags: any[] = [];
	if (content.length > 2000 && content.length <= 4000) {
		delete replyOptions.content;
		replyOptions.components = [new Djs.TextDisplayBuilder().setContent(content)];
		flags.push(Djs.MessageFlags.IsComponentsV2);
		replyOptions.flags = [Djs.MessageFlags.IsComponentsV2];
	} else if (content.length > 4000) {
		replyOptions.content = content.split("\n")[0];
		let newContent = content.split("\n").slice(1).join("\n");

		const compiledComments = new RegExp(COMPILED_COMMENTS).exec(newContent)?.groups
			?.comment;
		if (
			compiledComments &&
			compiledComments.length > 0 &&
			compiledComments.length <= 4000
		) {
			replyOptions.content += `\n${compiledComments}`;
			newContent = newContent.replace(compiledComments, "").trim();
		}
		replyOptions.files = [
			new Djs.AttachmentBuilder(Buffer.from(newContent, "utf-8"), {
				name: "roll_result.md",
			}),
		];
	}

	if (source instanceof Djs.Message) {
		const channel = source.channel as DiscordTextChannel;
		return deleteInput
			? await channel.send(replyOptions)
			: await source.reply(replyOptions);
	}

	const replyInteraction = replyOptions as Djs.InteractionReplyOptions;

	if (hideResult) {
		flags.push(Djs.MessageFlags.Ephemeral);
		replyInteraction.flags = flags;
	}
	return await source.botReply(replyOptions as Djs.InteractionReplyOptions);
}
