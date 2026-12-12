import type { StatisticalTemplate } from "@dicelette/core";
import type { Translation } from "@dicelette/types";
import { capitalizeBetweenPunct } from "@dicelette/utils";
import * as Djs from "discord.js";
import { createCustomCritical } from "./embeds";
import "@dicelette/discord_ext";

export function templateEmbed(templateData: StatisticalTemplate, ul: Translation) {
	const button = new Djs.ButtonBuilder()
		.setCustomId("register")
		.setLabel(ul("register.button"))
		.setStyle(Djs.ButtonStyle.Primary);
	const components =
		new Djs.ActionRowBuilder<Djs.MessageActionRowComponentBuilder>().addComponents(
			button
		);
	let embedTemplate = new Djs.EmbedBuilder()
		.setTitle(ul("embed.template"))
		.setDescription(ul("register.embed.description"))
		.setThumbnail(
			"https://github.com/dicelette/discord-dicelette/blob/main/assets/template.png?raw=true"
		)
		.setColor("Random");
	let statisticsEmbed: undefined | Djs.EmbedBuilder;
	if (templateData.statistics) {
		statisticsEmbed = new Djs.EmbedBuilder()
			.setTitle(ul("common.statistics").capitalize())
			.setThumbnail(
				"https://github.com/dicelette/discord-dicelette/blob/main/assets/player.png?raw=true"
			);
		for (const [stat, value] of Object.entries(templateData.statistics)) {
			const { min, max, combinaison, exclude } = value;
			let msg = "";
			if (combinaison) msg += `- Combinaison${ul("common.space")}: \`${combinaison}\`\n`;
			if (min !== undefined) msg += `- Min${ul("common.space")}: \`${min}\`\n`;
			if (max) msg += `- Max${ul("common.space")}: \`${max}\`\n`;
			msg += `- __${ul("register.embed.exclude")}__${ul("common.space")}: ${exclude ? ul("common.yes") : ul("common.no")}\n`;
			if (msg.length === 0) msg = ul("register.embed.noValue");
			statisticsEmbed.addFields({
				inline: true,
				name: stat.capitalize(),
				value: msg,
			});
		}
	}
	if (templateData.diceType && templateData.diceType.trim().length > 0)
		embedTemplate.addFields({
			name: ul("common.dice").capitalize(),
			value: `\`${capitalizeBetweenPunct(templateData.diceType)}\``,
		});
	if (templateData.critical) {
		let msgComparator = "";
		if (templateData.critical?.success)
			msgComparator += `- ${ul("roll.critical.success")}${ul("common.space")}: \`${templateData.critical.success}\`\n`;
		if (templateData.critical?.failure)
			msgComparator += `- ${ul("roll.critical.failure")}${ul("common.space")}: \`${templateData.critical.failure}\`\n`;
		if (msgComparator.length > 0)
			embedTemplate.addFields({
				name: ul("register.embed.comparator"),
				value: msgComparator,
			});
	}
	if (templateData.customCritical)
		embedTemplate = createCustomCritical(embedTemplate, templateData.customCritical);
	if (templateData.total) {
		embedTemplate.addFields({
			inline: true,
			name: ul("common.total"),
			value: `\`${templateData.total}\``,
		});
		embedTemplate.addFields({
			inline: true,
			name: ul("register.embed.forceDistrib"),
			value: `\`${templateData.forceDistrib ? ul("common.yes") : ul("common.no")}\``,
		});
	}
	let diceEmbed: undefined | Djs.EmbedBuilder;
	if (templateData.damage) {
		diceEmbed = new Djs.EmbedBuilder()
			.setTitle(ul("embed.dice"))
			.setThumbnail(
				"https://raw.githubusercontent.com/dicelette/discord-dicelette/main/assets/dice.png"
			);
		for (const [dice, value] of Object.entries(templateData.damage))
			diceEmbed.addFields({
				inline: true,
				name: dice.capitalize(),
				value: value.trim().length > 0 ? `\`${value}\`` : "_ _",
			});
	}
	return {
		embeds: [embedTemplate, statisticsEmbed, diceEmbed].filter(
			(embed) => embed !== undefined
		),
		components,
	};
}
