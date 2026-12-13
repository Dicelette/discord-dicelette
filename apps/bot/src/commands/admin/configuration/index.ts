import type { EClient } from "@dicelette/client";
import { getInteractionContext as getLangAndConfig } from "@dicelette/helpers";
import { t } from "@dicelette/localization";
import { LINKS } from "@dicelette/types";
import * as Djs from "discord.js";
import "@dicelette/discord_ext";
import { editMeCommand } from "./editMe";

export const configuration = {
	data: new Djs.SlashCommandBuilder()
		.setNames("config.name")
		.setDefaultMemberPermissions(Djs.PermissionFlagsBits.ManageRoles)
		.setIntegrationTypes(Djs.ApplicationIntegrationType.GuildInstall)
		.setContexts(Djs.InteractionContextType.Guild)
		.setDescriptions("config.description")
		.addSubcommand((sub) =>
			sub
				.setNames("config.dashboard.name")
				.setDescriptions("config.dashboard.description")
		)
		.addSubcommand((sub) =>
			sub
				.setNames("editMe.name")
				.setDescriptions("editMe.description")
				.addStringOption((option) =>
					option
						.setNames("editMe.nick.name")
						.setDescriptions("editMe.nick.description")
						.setRequired(false)
				)
				.addStringOption((option) =>
					option
						.setNames("editMe.bio.name")
						.setDescriptions("editMe.bio.description")
						.setRequired(false)
				)
				.addAttachmentOption((att) =>
					att
						.setNames("editMe.asset.name")
						.setDescriptions("editMe.asset.description")
						.setRequired(false)
				)
				.addAttachmentOption((att) =>
					att
						.setNames("editMe.banner.name")
						.setDescriptions("editMe.banner.description")
						.setRequired(false)
				)
		),

	async execute(interaction: Djs.ChatInputCommandInteraction, client: EClient) {
		if (!interaction.guild) return;
		const { ul } = getLangAndConfig(client, interaction);
		const subcommand = interaction.options.getSubcommand(true);
		if (subcommand === t("editMe.name")) return await editMeCommand(interaction, ul);
		if (subcommand === t("config.dashboard.name"))
			return await interaction.reply({
				content: ul("config.dashboard.reply", {
					link: `${LINKS.buttons.dashboard}dashboard/${interaction.guild.id}`,
				}),
				flags: Djs.MessageFlags.Ephemeral,
			});
	},
};
export { clearCacheKey, createCacheKey, triggerPity } from "./pity";
