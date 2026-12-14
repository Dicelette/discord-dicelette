import { fetchChannel } from "@dicelette/helpers";
import type { DiscordChannel } from "@dicelette/types";
import { logger } from "@dicelette/utils";
import type * as Djs from "discord.js";
import { isValidChannel } from "utils";

/** Fetches a valid guild text channel and unarchives it; error reporting is left to the caller. */
export async function searchUserChannel(
	interaction: Djs.BaseInteraction,
	channelId: string
): Promise<DiscordChannel> {
	try {
		const channel = await fetchChannel(interaction.guild!, channelId);
		if (!channel || !isValidChannel(channel, interaction)) return;
		const thread = channel as NonNullable<DiscordChannel>;
		if (thread.isThread() && thread.archived) await thread.setArchived(false);
		return thread;
	} catch (error) {
		logger.warn("Error while fetching channel", error);
		return;
	}
}
