import type { EClient } from "@dicelette/client";
import { GUILD_CHANNEL_KEYS, type GuildData, type UserMessageId } from "@dicelette/types";
import { logger } from "@dicelette/utils";
import type * as Djs from "discord.js";
import { addRestriction } from "event";
import { deleteUserInChar } from "./memory";

export function deleteUser(
	interaction: Djs.CommandInteraction | Djs.ModalSubmitInteraction,
	guildData: GuildData,
	user?: Djs.User | null,
	charName?: string | null
) {
	const userCharIndex = guildData.user[user?.id ?? interaction.user.id].findIndex(
		(char) => {
			return char.charName?.standardize() === charName?.standardize();
		}
	);
	if (userCharIndex === -1) {
		return guildData;
	}
	guildData.user[user?.id ?? interaction.user.id].splice(userCharIndex, 1);
	return guildData;
}

/** Removes the user key itself: `settings.delete(guild, "user.<id>")` would leave it as `undefined`. */
export function deleteUserData(client: EClient, guildId: string, userId: string) {
	const users = client.settings.get(guildId, "user");
	if (users && userId in users) {
		delete users[userId];
		client.settings.set(guildId, users, "user");
	}
	client.deleteCharacter(guildId, userId);
}

/** Removes the character registrations pointing to a sheet message. */
export function deleteByMessageIds(
	[messageId, channelId]: UserMessageId,
	guildId: string,
	client: EClient
) {
	const dbUser = client.settings.get(guildId, "user");
	if (!dbUser) return;
	for (const [user, chars] of Object.entries(dbUser)) {
		if (!chars) continue;
		const removed = chars.filter(
			({ messageId: [charMessageId, charChannelId] }) =>
				charMessageId === messageId && charChannelId === channelId
		);
		if (removed.length === 0) continue;
		logger.info(`Deleted ${removed.map((c) => c.charName).join(", ")} for user ${user}`);
		const kept = chars.filter((char) => !removed.includes(char));
		if (kept.length === 0) {
			deleteUserData(client, guildId, user);
			continue;
		}
		client.settings.set(guildId, kept, `user.${user}`);
		for (const { charName } of removed)
			deleteUserInChar(
				client.characters,
				user,
				guildId,
				charName,
				client.characterCacheTimestamps
			);
	}
}

/** Removes user character data and guild settings referencing a deleted channel/thread. */
export async function deleteIfChannelOrThread(
	client: EClient,
	guildID: string,
	channel: Djs.NonThreadGuildBasedChannel | Djs.AnyThreadChannel
) {
	const db = client.settings;
	const channelID = channel.id;
	cleanUserDB(client, channel);
	if (db.get(guildID, "templateID.channelId") === channelID) {
		const templateID = db.get(guildID, "templateID");
		client.clearTemplateAutocompleteCache(templateID);
		db.delete(guildID, "templateID");
		client.template.delete(guildID);
		await addRestriction(client, guildID);
	}
	for (const key of GUILD_CHANNEL_KEYS)
		if (db.get(guildID, key) === channelID) db.delete(guildID, key);
}

function cleanUserDB(
	client: EClient,
	thread: Djs.GuildTextBasedChannel | Djs.ThreadChannel | Djs.NonThreadGuildBasedChannel
) {
	const guildDB = client.settings;
	const characters = client.characters;
	const dbUser = guildDB.get(thread.guild.id, "user");
	if (!dbUser) return;
	if (!thread.isTextBased()) return;
	// If a private channel was deleted, only that character's sheet is removed here.
	for (const [user, data] of Object.entries(dbUser)) {
		if (!data) continue;
		const filterChar = data.filter((char) => {
			return char.messageId[1] !== thread.id;
		});
		const charDeleted = data.find((char) => {
			return char.messageId[1] === thread.id;
		});
		logger.trace(
			`Deleted ${data.length - filterChar.length} characters for user ${user}`
		);
		if (filterChar.length === 0) deleteUserData(client, thread.guild.id, user);
		else guildDB.set(thread.guild.id, filterChar, `user.${user}`);
		if (charDeleted)
			deleteUserInChar(
				characters,
				user,
				thread.guild.id,
				charDeleted?.charName,
				client.characterCacheTimestamps
			);
	}
}
