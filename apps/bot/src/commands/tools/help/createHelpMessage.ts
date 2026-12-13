import { ln, t } from "@dicelette/localization";
import { LINKS, type Settings, type Translation } from "@dicelette/types";
import { logger } from "@dicelette/utils";
import dedent from "dedent";
import * as Djs from "discord.js";
import { fetchAllCommands, getConfigId, getHelpDBCmd } from "./commandId";

export function createHelpMessageDB(
	guildID: Djs.Snowflake,
	ul: Translation,
	db: Settings,
	commandsID?: Djs.Collection<string, Djs.ApplicationCommand<unknown>>
) {
	if (!db.has(guildID, "templateID") || !commandsID) return "";
	const ids = getHelpDBCmd(commandsID);
	return ul("help.messageDB", {
		calc: ids?.[t("calc.title")],
		dbroll: ids?.[t("dbRoll.name")],
		display: ids?.[t("display.title")],
		graph: ids?.[t("graph.name")],
		macro: ids?.[t("common.macro")],
	});
}

export async function helpAtInvit(guild: Djs.Guild): Promise<void> {
	const cmdsId = await fetchAllCommands(guild);
	const lang = guild.preferredLocale;
	const ul = ln(lang);
	const docLinkExt = lang === "fr" ? "" : "en/";
	const docLink = `https://wwww.dicelette.app/${docLinkExt}`;
	//get system channel
	let systemChannel = guild.systemChannel ?? "dm";
	if (
		systemChannel instanceof Djs.TextChannel &&
		(!systemChannel.isTextBased() ||
			!systemChannel.viewable ||
			!systemChannel.permissionsFor(guild.members.me!).has("SendMessages"))
	)
		systemChannel = "dm";

	const configId = getConfigId(cmdsId);
	const command = configId ? `</admin dashboard:${configId}>` : "`/admin dashboard`";
	const msg = dedent(`
	${ul("help.invit.serv", { serv: guild.name })}
	${ul("help.invit.dashboard", { command, lang, link: LINKS.buttons.dashboard })}

	${ul("help.invit.link", { docLink })}`);
	const owner = await guild.fetchOwner();
	if (systemChannel === "dm") {
		await owner.send(msg);
	} else if (systemChannel instanceof Djs.TextChannel) {
		try {
			await systemChannel.send(msg);
		} catch (_e) {
			await owner.send(msg);
			logger.warn(_e as Error);
		}
	}
}
