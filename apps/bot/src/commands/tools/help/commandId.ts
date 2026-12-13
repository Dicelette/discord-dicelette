import { t } from "@dicelette/localization";
import type { Settings } from "@dicelette/types";
import type * as Djs from "discord.js";

/**
 * Global commands (roll, config, help...) are not returned by `guild.commands`, only the guild-scoped ones.
 * Guild commands come first so they win over a global command with the same name (dev mode).
 */
export async function fetchAllCommands(guild: Djs.Guild) {
	const [guildCommands, globalCommands] = await Promise.all([
		guild.commands.fetch(),
		guild.client.application.commands.fetch(),
	]);
	return guildCommands.concat(globalCommands);
}

function getCommandIds(
	commandsID: Djs.Collection<string, Djs.ApplicationCommand<unknown>>,
	commandNames: string[]
) {
	const ids: Record<string, string | undefined> = {};
	for (const cmd of commandNames) {
		ids[cmd] = commandsID.findKey((command) => command.name === cmd);
	}
	return ids;
}

export function getHelpDBCmd(
	commandsID: Djs.Collection<string, Djs.ApplicationCommand<unknown>>
) {
	const commandToFind = [
		t("common.macro"),
		t("dbRoll.name"),
		t("graph.name"),
		t("display.title"),
		t("calc.title"),
	];
	return getCommandIds(commandsID, commandToFind);
}

export function getConfigId(
	commandsID: Djs.Collection<string, Djs.ApplicationCommand<unknown>>
) {
	return commandsID.findKey((command) => command.name === t("config.name"));
}

export function getIDForAdminDB(
	commandsID: Djs.Collection<string, Djs.ApplicationCommand<unknown>>,
	db: Settings,
	guildID?: Djs.Snowflake
) {
	if (!guildID || !db.has(guildID, "templateID.channelId")) return;
	const commandToFind = [
		t("deleteChar.name"),
		t("mjRoll.name"),
		t("dbRoll.name"),
		t("common.macro"),
		t("calc.title"),
	];
	const ids = getCommandIds(commandsID, commandToFind);

	if (ids[t("mjRoll.name")]) {
		ids["gm macro"] = ids[t("mjRoll.name")];
		ids["gm dbroll"] = ids[t("mjRoll.name")];
		ids["gm calc"] = ids[t("mjRoll.name")];
	}

	return ids;
}
