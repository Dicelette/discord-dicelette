import { FormulaError, isNumber, type StatisticalTemplate } from "@dicelette/core";
import {
	addAutoRole,
	fetchAvatarUrl,
	fetchChannel,
	pingModeratorRole,
	reuploadAvatar,
} from "@dicelette/helpers";
import { parseEmbedFields } from "@dicelette/parse_result";
import { SELF_REGISTER_LEGACY_CHANNEL, type UserData } from "@dicelette/types";
import {
	allValueUndefOrEmptyString,
	cleanAvatarUrl,
	getIdFromMention,
	logger,
	NAME_MENTION_PATTERN,
	NoChannel,
	NoEmbed,
	QUERY_URL_PATTERNS,
	selfRegisterAllowance,
	verifyAvatarUrl,
} from "@dicelette/utils";
import { getTemplateByInteraction } from "database";
import * as Djs from "discord.js";
import { MacroFeature, STATS_PER_PAGE, StatsFeature } from "features";
import * as Messages from "messages";
import { continueCancelButtons } from "utils";
import { BaseFeature } from "./base";

/**
 * Handles user registration and management
 */
export class UserFeature extends BaseFeature {
	/**
	 * Handles the start of user registration from a button interaction
	 */
	async start(): Promise<void> {
		const interaction = this.interaction as Djs.ButtonInteraction;
		if (!this.template) return;

		const moderatorPermission = interaction.guild?.members.cache
			.get(this.interactionUser.id)
			?.permissions.has(Djs.PermissionsBitField.Flags.ManageRoles);
		const isModerator =
			selfRegisterAllowance(this.selfRegister).allowSelfRegister || moderatorPermission;

		if (isModerator) await this.show(moderatorPermission);
		else
			await interaction.botReply({
				content: this.ul("modals.noPermission"),
				flags: Djs.MessageFlags.Ephemeral,
			});
	}

	/**
	 * Modal opened to register a new user with the name of the character and the user id
	 */
	private async show(isModerator?: boolean): Promise<void> {
		const interaction = this.interaction as Djs.ButtonInteraction;
		if (!this.template) return;

		let nbOfPages = 1;
		if (this.template.statistics) {
			//combinaison are never prompted for, and the stats modals hold up to STATS_PER_PAGE of them
			const nbOfStatistique = Object.values(this.template.statistics).filter(
				(stat) => !stat.combinaison
			).length;
			nbOfPages = Math.ceil(nbOfStatistique / STATS_PER_PAGE) + 1;
		}

		const modal = new Djs.ModalBuilder()
			.setCustomId("firstPage")
			.setTitle(this.ul("modals.firstPage", { page: nbOfPages }));

		const charNameInput: Djs.LabelBuilder = new Djs.LabelBuilder()
			.setLabel(this.ul("common.charName"))
			.setTextInputComponent((text) =>
				text
					.setCustomId("charName")
					.setPlaceholder(this.ul("modals.charName.description"))
					.setRequired(this.template?.charName || false)
					.setValue("")
					.setStyle(Djs.TextInputStyle.Short)
			);

		const userIdInputs: Djs.LabelBuilder = new Djs.LabelBuilder()
			.setLabel(this.ul("common.user"))
			.setUserSelectMenuComponent((user) =>
				user
					.setCustomId("userID")
					.setPlaceholder(this.ul("modals.user.description"))
					.setRequired(true)
					.setDefaultUsers([interaction.user.id])
					.setMaxValues(1)
			);

		const avatarInputs: Djs.LabelBuilder = new Djs.LabelBuilder()
			.setLabel(this.ul("modals.avatar.name"))
			.setDescription(this.ul("modals.avatar.file.description"))
			.setFileUploadComponent((file) =>
				file.setCustomId("avatarFile").setRequired(false).setMaxValues(1)
			);

		const channelIdInput: Djs.LabelBuilder = new Djs.LabelBuilder()
			.setLabel(this.ul("modals.channel.name"))
			.setDescription(this.ul("modals.channel.description"))
			.setChannelSelectMenuComponent((channel) =>
				channel
					.setCustomId("channelId")
					.setRequired(false)
					.setMaxValues(1)
					.setChannelTypes(
						Djs.ChannelType.PublicThread,
						Djs.ChannelType.GuildText,
						Djs.ChannelType.PrivateThread,
						Djs.ChannelType.GuildForum
					)
			);
		const components = [charNameInput, avatarInputs];
		const selfRegister = selfRegisterAllowance(this.selfRegister);
		if (!selfRegister.allowSelfRegister || isModerator)
			//set the userIdInput in the first position if selfRegister is false or the user is a moderator
			components.unshift(userIdInputs);
		if (!selfRegister.disallowChannel || isModerator) components.push(channelIdInput);
		if (this.havePrivate && isModerator) {
			const privateInput: Djs.LabelBuilder = new Djs.LabelBuilder()
				.setLabel(this.ul("modals.private.name"))
				.setDescription(this.ul("modals.private.description"))
				.setCheckboxComponent((checkbox) => checkbox.setCustomId("private"));
			components.push(privateInput);
		}

		modal.setLabelComponents(components);
		await interaction.showModal(modal);
	}

	/**
	 * Handles a modal submission to register user statistics for a specific page
	 */
	async pageNumber(): Promise<void> {
		const interaction = this.interaction as Djs.ModalSubmitInteraction;
		if (!this.client) return;

		const pageNumberStr = interaction.customId.replace("page", "");
		if (!isNumber(pageNumberStr)) return;
		const template = await getTemplateByInteraction(interaction, this.client);
		if (!template) {
			await interaction.botReply({
				embeds: [
					Messages.embedError(
						this.ul("error.template.notFound", {
							guildId: interaction.guild?.name ?? interaction.guildId,
						}),
						this.ul
					),
				],
			});
			return;
		}
		const stats = new StatsFeature({
			interaction,
			interactionUser: this.interactionUser,
			template,
			ul: this.ul,
		});

		const selfRegister = selfRegisterAllowance(
			this.client.settings.get(interaction.guild!.id, "allowSelfRegister")
		);
		const moderator = interaction.guild?.members.cache
			.get(interaction.user.id)
			?.permissions.has(Djs.PermissionsBitField.Flags.ManageRoles);
		const moderation = selfRegister.moderation && !moderator;

		await stats.register(Number.parseInt(pageNumberStr, 10), moderation);
	}

	/**
	 * Handles the submission of the first page of a statistics registration modal
	 */
	async firstPage(): Promise<void> {
		const interaction = this.interaction as Djs.ModalSubmitInteraction;
		if (
			!interaction.guild ||
			!interaction.channel ||
			interaction.channel.isDMBased() ||
			!this.client
		)
			return;
		const template = await getTemplateByInteraction(interaction, this.client);
		if (!template) return;
		await this.createFirstPage(template);
	}

	/**
	 * Creates and sends an embed summarizing user registration details from a modal interaction
	 */
	private async createFirstPage(template: StatisticalTemplate): Promise<void> {
		const interaction = this.interaction as Djs.ModalSubmitInteraction;
		if (!this.client) return;

		const channel = interaction.channel;
		if (!channel) throw new NoChannel();

		const selfRegister = selfRegisterAllowance(
			this.client.settings.get(interaction.guild!.id, "allowSelfRegister")
		);
		const moderator = interaction.guild?.members.cache
			.get(interaction.user.id)
			?.permissions.has(Djs.PermissionsBitField.Flags.ManageRoles);
		const user =
			!selfRegister.allowSelfRegister || moderator
				? interaction.fields.getSelectedUsers("userID", true)?.first()
				: interaction.user;

		if (!user) {
			await interaction.botReply({
				embeds: [Messages.embedError(this.ul("error.user.notFound.generic"), this.ul)],
				flags: Djs.MessageFlags.Ephemeral,
			});
			return;
		}

		const allowCustomChannel =
			(!selfRegister.disallowChannel && selfRegister.allowSelfRegister) || moderator;

		const customChannel = allowCustomChannel
			? interaction.fields
					.getSelectedChannels("channelId", false, [
						Djs.ChannelType.PublicThread,
						Djs.ChannelType.GuildText,
						Djs.ChannelType.PrivateThread,
						Djs.ChannelType.GuildForum,
					])
					?.first()
			: undefined;

		const charName = interaction.fields.getTextInputValue("charName");
		if (NAME_MENTION_PATTERN.test(charName)) {
			await interaction.botReply({
				embeds: [
					Messages.embedError(this.ul("error.charNameMention", { charName }), this.ul),
				],
				flags: Djs.MessageFlags.Ephemeral,
			});
			return;
		}

		const privateChannel = this.client.settings.get(
			interaction.guild!.id,
			"privateChannel"
		);
		const isPrivate =
			privateChannel && moderator // Allow private channel only if the user is a moderator
				? interaction.fields.getCheckbox("private")
				: false;
		const avatar = interaction.fields.getUploadedFiles("avatarFile")?.first();
		const files = [];
		let avatarStr = "";
		if (avatar?.contentType?.match(QUERY_URL_PATTERNS.VALID_EXTENSIONS)) {
			const avatarAttachment = new Djs.AttachmentBuilder(avatar.url, {
				name: avatar.name,
			});
			files.push(avatarAttachment);
			avatarStr = `attachment://${avatarAttachment.name}`;
		} else if (avatar && !avatar.contentType?.match(QUERY_URL_PATTERNS.VALID_EXTENSIONS))
			avatarStr = "error";

		let sheetId = this.client.settings.get(interaction.guild!.id, "managerId");
		if (isPrivate && privateChannel) sheetId = privateChannel;
		if (customChannel) sheetId = customChannel.id;

		let verifiedAvatar = avatarStr.length > 0 ? verifyAvatarUrl(avatarStr) : null;
		if (avatarStr === "error") verifiedAvatar = false;
		const existChannel = sheetId
			? await fetchChannel(
					interaction.guild!,
					sheetId,
					customChannel as Djs.GuildBasedChannel | undefined
				)
			: undefined;
		if (!existChannel) {
			await interaction.botReply({
				embeds: [Messages.embedError(this.ul("error.channel.thread"), this.ul)],
				flags: Djs.MessageFlags.Ephemeral,
			});
			return;
		}
		const embed = new Djs.EmbedBuilder()
			.setTitle(this.ul("embed.add"))
			.setThumbnail(
				verifiedAvatar ? avatarStr : await fetchAvatarUrl(interaction.guild!, user)
			)
			.setFooter({ text: this.ul("common.page", { nb: 1 }) })
			.addFields(
				{
					inline: true,
					name: this.ul("common.charName"),
					value: charName.length > 0 ? charName : this.ul("common.noSet"),
				},
				{
					inline: true,
					name: this.ul("common.user"),
					value: Djs.userMention(user.id),
				},
				{
					inline: true,
					name: this.ul("common.isPrivate"),
					value: isPrivate ? "✓" : "✕",
				}
			);
		if (sheetId) {
			embed.addFields({ inline: true, name: "_ _", value: "_ _" });
			embed.addFields({
				inline: true,
				name: this.ul("common.channel").capitalize(),
				value: `${Djs.channelMention(sheetId as string)}`,
			});
			embed.addFields({ inline: true, name: "_ _", value: "_ _" });
		}

		if (template.statistics) {
			await interaction.botReply({
				components: [continueCancelButtons(this.ul)],
				content:
					verifiedAvatar !== false
						? ""
						: `:warning: **${this.ul("error.avatar.url")}** \n-# *${this.ul("edit_avatar.default")}*`,
				embeds: [embed],
				files,
			});
			return;
		}
		const allButtons = MacroFeature.buttons(
			this.ul,
			selfRegister.moderation && !moderator
		);

		await interaction.botReply({ components: [allButtons], embeds: [embed] });
	}

	/**
	 * Interaction to continue to the next page of the statistics when registering a new user
	 */
	async continuePage(): Promise<void> {
		const interaction = this.interaction as Djs.ButtonInteraction;
		if (!this.template) return;

		const isModerator =
			selfRegisterAllowance(this.selfRegister).allowSelfRegister ||
			interaction.guild?.members.cache
				.get(this.interactionUser.id)
				?.permissions.has(Djs.PermissionsBitField.Flags.ManageRoles);
		if (!isModerator) {
			await interaction.botReply({
				content: this.ul("modals.noPermission"),
				flags: Djs.MessageFlags.Ephemeral,
			});
			return;
		}
		//the button carries the page the sheet sits on, so the next modal is that page + 1
		const pageNumberStr = interaction.customId.replace("continue", "");
		const page = !isNumber(pageNumberStr) ? 1 : Number.parseInt(pageNumberStr, 10);
		const embed = Messages.getEmbeds(interaction.message, "user");
		if (!embed || !this.template.statistics) return;
		const statsEmbed =
			Messages.getEmbeds(interaction.message, "stats") ??
			Messages.createStatsEmbed(this.ul);
		const allTemplateStat = Object.keys(this.template.statistics).map((stat) =>
			stat.unidecode()
		);

		const statsAlreadySet = Object.keys(
			parseEmbedFields(statsEmbed.data as Djs.Embed, false)
		)
			.filter((stat) => allTemplateStat.includes(stat.unidecode()))
			.map((stat) => stat.unidecode());
		if (statsAlreadySet.length === allTemplateStat.length) {
			await interaction.botReply({
				content: this.ul("modals.alreadySet"),
				flags: Djs.MessageFlags.Ephemeral,
			});
			return;
		}
		const stats = new StatsFeature({
			interaction,
			interactionUser: this.interactionUser,
			template: this.template,
			ul: this.ul,
		});
		await stats.show(statsAlreadySet, page + 1);
	}

	/**
	 * Validate the user and create the embeds when the button is clicked
	 */
	async button(): Promise<void> {
		const interaction = this.interaction as Djs.ButtonInteraction;
		if (!this.template || !this.client || !this.characters) return;
		const { allowSelfRegister, moderation } = selfRegisterAllowance(
			this.client.settings.get(interaction.guild!.id, "allowSelfRegister")
		);
		const isModerator =
			(allowSelfRegister && !moderation) ||
			interaction.guild?.members.cache
				.get(this.interactionUser.id)
				?.permissions.has(Djs.PermissionsBitField.Flags.ManageRoles);
		if (isModerator) await this.validateUser();
		else {
			let notAllowedMsg = this.ul("modals.noPermission");
			notAllowedMsg += `\n${this.ul("modals.onlyModerator")}`;
			await this.sendValidationMessage();
			await interaction.botReply({
				content: notAllowedMsg,
				flags: Djs.MessageFlags.Ephemeral,
			});
		}
	}

	/**
	 * Sends a validation message to moderators or the owner
	 */
	async sendValidationMessage(url?: string): Promise<void> {
		const interaction = this.interaction as
			| Djs.ButtonInteraction
			| Djs.ModalSubmitInteraction;
		if (!this.client) return;

		const guild = interaction.guild!;
		const settings = this.client.settings;
		const allowSelfRegister = settings.get(guild.id, "allowSelfRegister");
		const legacyChannel =
			typeof allowSelfRegister === "string" &&
			SELF_REGISTER_LEGACY_CHANNEL.test(allowSelfRegister)
				? allowSelfRegister
				: undefined;
		const channels = new Set(
			[
				settings.get(guild.id, "validationChannel"),
				legacyChannel,
				settings.get(guild.id, "logs"),
			].filter((id): id is string => !!id)
		);
		const content = (role: string) =>
			this.ul("logs.validationWaiting", {
				role,
				url: url || interaction.message?.url || "",
				user: `${this.interactionUser.id}`,
			});
		const moderators = `\n-# ${pingModeratorRole(guild)}`;
		for (const channel of channels)
			if (await Messages.sendLogs(content(moderators), guild, settings, true, channel))
				return;
		const systemChannel = guild.safetyAlertsChannel;
		if (systemChannel?.isSendable()) {
			await systemChannel.send({ content: content(moderators) });
			return;
		}
		try {
			const owner = await guild.fetchOwner();
			await owner.send({ content: content("") });
		} catch (e) {
			logger.warn(e as Error, "button: can't send DM to the owner");
		}
	}

	/**
	 * Validates a user's registration and compiles their statistics
	 */
	private async validateUser(): Promise<void> {
		const interaction = this.interaction as Djs.ButtonInteraction;
		if (!this.template || !this.client || !this.characters) return;
		if (!interaction.deferred)
			await interaction.deferReply({ flags: Djs.MessageFlags.Ephemeral });

		const userEmbed = Messages.getEmbeds(interaction.message, "user");
		if (!userEmbed) throw new NoEmbed();
		const oldEmbedsFields = parseEmbedFields(userEmbed.data as Djs.Embed);
		const jsonThumbnail = userEmbed.data.thumbnail?.url;
		let userID = oldEmbedsFields?.["common.user"];
		let charName: string | undefined = oldEmbedsFields?.["common.charName"];
		const isPrivate = oldEmbedsFields["common.isPrivate"] === "common.yes";
		const channelToPost = oldEmbedsFields?.["common.channel"];
		if (channelToPost) {
			const channel = await fetchChannel(
				interaction.guild!,
				getIdFromMention(channelToPost)
			);
			if (!channel) {
				await interaction.botReply({
					embeds: [
						Messages.embedError(
							this.ul("error.channel.notFound", { channel: channelToPost }),
							this.ul
						),
					],
					flags: Djs.MessageFlags.Ephemeral,
				});
				return;
			}
		}
		if (charName && charName === "common.noSet") charName = undefined;
		if (!userID) {
			await interaction.botReply({
				embeds: [Messages.embedError(this.ul("error.user.notFound.generic"), this.ul)],
				flags: Djs.MessageFlags.Ephemeral,
			});
			return;
		}
		userID = getIdFromMention(userID);
		const files = interaction.message.attachments.map(
			(att) => new Djs.AttachmentBuilder(att.url, { name: att.name })
		);
		let avatarStr = jsonThumbnail || "";
		if (jsonThumbnail?.match(QUERY_URL_PATTERNS.DISCORD_CDN)) {
			const fileName = jsonThumbnail.split("?")[0].split("/").pop() || `${userID}_avatar`;
			const result = await reuploadAvatar(
				{ name: fileName, url: jsonThumbnail },
				this.ul
			);
			avatarStr = result.name;
			files.push(result.newAttachment);
		}
		//prevent duplicate files
		const uniqueFiles = Array.from(new Set(files.map((f) => f.name))).map(
			(name) => files.find((f) => f.name === name)!
		);
		const userDataEmbed = Messages.createUserEmbed(this.ul, avatarStr, userID, charName);
		const oldDiceEmbeds = Messages.getEmbeds(interaction.message, "damage");
		const oldStatsEmbed = Messages.getEmbeds(interaction.message, "stats");
		const oldDiceEmbedsFields = oldDiceEmbeds ? (oldDiceEmbeds.data.fields ?? []) : [];
		const statEmbedsFields = oldStatsEmbed ? (oldStatsEmbed.data.fields ?? []) : [];
		let diceEmbed: Djs.EmbedBuilder | undefined;
		let statsEmbed: Djs.EmbedBuilder | undefined;
		for (const field of oldDiceEmbedsFields) {
			if (!diceEmbed) diceEmbed = Messages.createDiceEmbed(this.ul);

			diceEmbed.addFields({
				inline: true,
				name: field.name.unidecode(true).capitalize(),
				value:
					field.value && field.value.trim().length > 0 ? `\`${field.value}\`` : "_ _",
			});
		}
		for (const field of statEmbedsFields) {
			if (!statsEmbed) {
				statsEmbed = Messages.createStatsEmbed(this.ul);
			}
			statsEmbed.addFields({
				inline: true,
				name: field.name.unidecode(true).capitalize(),
				value: field.value,
			});
		}

		const parsedStats = statsEmbed
			? parseEmbedFields(statsEmbed.data as Djs.Embed, false)
			: undefined;
		const stats: Record<string, number> = {};
		for (const [name, value] of Object.entries(parsedStats ?? {})) {
			let statValue = Number.parseInt(value, 10);
			if (!isNumber(value)) {
				const splittedValue = value.removeBacktick().split("=")[1];
				if (!splittedValue.length) throw new FormulaError(value, "validate_user");
				statValue = Number.parseInt(
					splittedValue.trim().removeBacktick().standardize(),
					10
				);
			}
			stats[name] = statValue;
		}

		const macroFields = diceEmbed?.data.fields ?? [];
		let templateMacro: Record<string, string> | undefined;
		if (macroFields.length > 0) {
			templateMacro = {};

			for (const damage of macroFields) {
				if (damage.value.trim().length === 0) continue;
				templateMacro[damage.name.unidecode(true)] = damage.value;
			}
		}
		// Add the template damage to the user if exists
		for (const [name, dice] of Object.entries(this.template.damage ?? {})) {
			if (!templateMacro) templateMacro = {};
			templateMacro[name] = dice;
			if (!diceEmbed) diceEmbed = Messages.createDiceEmbed(this.ul);

			//prevent duplicate fields in the dice embed
			if (MacroFeature.findDuplicate(diceEmbed, MacroFeature.normalizeName(name)))
				continue;
			diceEmbed.addFields({
				inline: true,
				name: `${name}`,
				value: dice.trim().length > 0 ? `\`${dice}\`` : "_ _",
			});
		}
		const userStatistique: UserData = {
			avatar: jsonThumbnail ? cleanAvatarUrl(jsonThumbnail) : undefined,
			damage: templateMacro,
			private: isPrivate,
			stats,
			template: {
				critical: this.template.critical,
				customCritical: this.template.customCritical,
				diceType: this.template.diceType,
			},
			userName: charName,
		};
		let templateEmbed: Djs.EmbedBuilder | undefined;
		if (
			(this.template.diceType && this.template.diceType.length > 0) ||
			!allValueUndefOrEmptyString(this.template.critical) ||
			!allValueUndefOrEmptyString(this.template.customCritical)
		) {
			templateEmbed = Messages.createTemplateEmbed(this.ul);
			if (this.template.diceType && this.template.diceType.length > 0)
				templateEmbed.addFields({
					inline: true,
					name: this.ul("common.dice").capitalize(),
					value: `\`${this.template.diceType}\``,
				});
			if (this.template.critical?.success) {
				templateEmbed.addFields({
					inline: true,
					name: this.ul("roll.critical.success"),
					value: `\`${this.template.critical.success}\``,
				});
			}
			if (this.template.critical?.failure) {
				templateEmbed.addFields({
					inline: true,
					name: this.ul("roll.critical.failure"),
					value: `\`${this.template.critical.failure}\``,
				});
			}
			const criticalTemplate = this.template.customCritical ?? {};
			templateEmbed = Messages.createCustomCritical(templateEmbed, criticalTemplate);
		}
		const allEmbeds = Messages.createEmbedsList(
			userDataEmbed,
			statsEmbed,
			diceEmbed,
			templateEmbed
		);

		await Messages.repostInThread(
			allEmbeds,
			interaction,
			userStatistique,
			userID,
			this.ul,
			{ dice: !!diceEmbed, stats: !!statsEmbed, template: !!templateEmbed },
			this.client.settings,
			getIdFromMention(channelToPost),
			this.characters,
			uniqueFiles,
			false
		);
		try {
			await interaction.message.delete();
		} catch (e) {
			logger.warn(e as Error, "validateUser: can't delete the message");
		}
		await addAutoRole(
			interaction,
			userID,
			!!diceEmbed,
			!!statsEmbed,
			this.client.settings
		);
		await interaction.botReply({
			content: this.ul("modals.finished"),
			flags: Djs.MessageFlags.Ephemeral,
		});
		return;
	}
}
