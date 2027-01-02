import { getInteractionContext as getLangAndConfig } from "@dicelette/helpers";
import { t } from "@dicelette/localization";
import { random } from "@dicelette/utils";
import type { EClient } from "client";
import * as Djs from "discord.js";

export const headtail = {
	data: new Djs.SlashCommandBuilder()
		.setNames("headtail.name")
		.setIntegrationTypes(
			Djs.ApplicationIntegrationType.GuildInstall,
			Djs.ApplicationIntegrationType.UserInstall
		)
		.setContexts(
			Djs.InteractionContextType.Guild,
			Djs.InteractionContextType.BotDM,
			Djs.InteractionContextType.PrivateChannel
		)
		.setDescriptions("headtail.description")
		.addStringOption((option) =>
			option
				.setNames("8ball.question.name")
				.setDescriptions("8ball.question.description")
				.setRequired(false)
		)
		.addStringOption((option) =>
			option
				.setNames("headtail.head.name")
				.setDescriptions("headtail.head.description")
				.setRequired(false)
		)
		.addStringOption((option) =>
			option
				.setNames("headtail.tail.name")
				.setDescriptions("headtail.tail.description")
				.setRequired(false)
		),
	async execute(interaction: Djs.ChatInputCommandInteraction, client: EClient) {
		const { ul } = getLangAndConfig(client, interaction);
		const question = interaction.options.getString(t("8ball.question.name"), false);
		const head = interaction.options.getString(t("headtail.head.name"), false);
		const tail = interaction.options.getString(t("headtail.tail.name"), false);
		const ht = [
			head || ul("headtail.head.name").toTitle(),
			tail || ul("headtail.tail.name").toTitle(),
		];
		const selected = random.sample(ht, 1)[0];
		const res = ul("choose.result", {
			items: selected,
		});
		const content = question ? `*${question}*\n  ${res}` : res;

		await interaction.reply({ content });
	},
};
