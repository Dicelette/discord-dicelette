import type { EClient } from "@dicelette/client";
import type { Translation } from "@dicelette/types";
import * as Djs from "discord.js";

/** DMs the player a GM rolled for, if they opted in; closed DMs are ignored. */
export async function notifyRolledUser(
	client: EClient,
	gm: Djs.User,
	player: Djs.User,
	reply: Djs.Message,
	ul: Translation
) {
	if (player.bot || player.id === gm.id) return;
	if (!client.userPreferences.get(player.id)?.sendDmWhenGmRoll) return;
	// Errors are ephemeral or sent as embeds.
	if (reply.flags.has(Djs.MessageFlags.Ephemeral) || reply.embeds.length) return;
	// Rolls in channels the player can't see stay secret.
	if (!(await canSee(player, reply.channel))) return;
	const header = ul("mjRoll.dm", {
		gm: gm.toString(),
		link: reply.url,
		server: reply.guild?.name ?? "",
	});
	const content = reply.content ? `${header}\n${reply.content}` : header;
	try {
		await player.send({
			allowedMentions: { parse: [] },
			content: content.length <= 2000 ? content : header,
		});
	} catch {
		// DMs closed.
	}
}

async function canSee(player: Djs.User, channel: Djs.Message["channel"]) {
	if (channel.isDMBased()) return true;
	try {
		const member = await channel.guild.members.fetch(player.id);
		if (!channel.permissionsFor(member).has(Djs.PermissionFlagsBits.ViewChannel))
			return false;
		if (channel.type === Djs.ChannelType.PrivateThread)
			await channel.members.fetch({ member: player.id });
		return true;
	} catch {
		return false;
	}
}
