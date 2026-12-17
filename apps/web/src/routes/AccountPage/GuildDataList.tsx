import type { ApiAccountData } from "@dicelette/api";
import { ExpandMore } from "@mui/icons-material";
import {
	Accordion,
	AccordionDetails,
	AccordionSummary,
	Avatar,
	Box,
	Chip,
	Link,
	Stack,
	Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import { guildIconUrl, useI18n } from "@shared";
import type { ReactNode } from "react";

type GuildData = ApiAccountData["guilds"][number];

function Section({ title, children }: { title: string; children: ReactNode }) {
	return (
		<Box>
			<Typography variant="subtitle2" sx={{ mb: 0.5 }}>
				{title}
			</Typography>
			{children}
		</Box>
	);
}

function AttributeGrid({ attributes }: { attributes: [string, number | string][] }) {
	return (
		<Box
			sx={{
				display: "grid",
				gridTemplateColumns: "repeat(auto-fill, minmax(8rem, 1fr))",
				gap: 1,
			}}
		>
			{attributes.map(([name, value]) => (
				<Box
					key={name}
					sx={{
						border: 1,
						borderColor: "divider",
						borderRadius: 1,
						px: 1.5,
						py: 1,
						minWidth: 0,
					}}
				>
					<Typography variant="caption" color="text.secondary" noWrap component="p">
						{name}
					</Typography>
					<Typography variant="h6" component="p" sx={{ lineHeight: 1.2 }}>
						{value}
					</Typography>
				</Box>
			))}
		</Box>
	);
}

/** Each snippet as two joined chips: name, then formula. */
function SnippetChips({ snippets }: { snippets: [string, string][] }) {
	return (
		<Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
			{snippets.map(([name, value]) => (
				<Box key={name} sx={{ display: "inline-flex", maxWidth: "100%" }}>
					<Chip
						label={name}
						size="small"
						variant="outlined"
						sx={(theme) => ({
							borderTopRightRadius: 0,
							borderBottomRightRadius: 0,
							bgcolor: alpha(theme.palette.primary.main, 0.12),
							color: "primary.main",
							fontWeight: 600,
						})}
					/>
					<Chip
						label={value}
						size="small"
						variant="outlined"
						sx={{
							borderTopLeftRadius: 0,
							borderBottomLeftRadius: 0,
							borderLeft: 0,
							fontFamily: "var(--code-font-family)",
							minWidth: 0,
						}}
					/>
				</Box>
			))}
		</Box>
	);
}

function GuildAccordion({ guild }: { guild: GuildData }) {
	const { t } = useI18n();
	const attributes = Object.entries(guild.settings?.attributes ?? {});
	const snippets = Object.entries(guild.settings?.snippets ?? {});
	const karma = guild.criticalCount;
	const rolls = karma ? karma.success + karma.failure : 0;

	return (
		<Accordion
			disableGutters
			variant="outlined"
			sx={{ borderRadius: 1, "&::before": { display: "none" } }}
		>
			<AccordionSummary expandIcon={<ExpandMore />}>
				<Box sx={{ display: "flex", alignItems: "center", gap: 1.5, minWidth: 0 }}>
					<Avatar
						src={guildIconUrl(guild.id, guild.icon) ?? undefined}
						sx={{ width: 32, height: 32, fontSize: 14 }}
					>
						{guild.name[0]}
					</Avatar>
					<Box sx={{ minWidth: 0 }}>
						<Typography noWrap>{guild.name}</Typography>
						<Typography variant="body2" color="text.secondary">
							{t("account.data.summary", {
								characters: guild.characters.length,
								rolls,
							})}
						</Typography>
					</Box>
				</Box>
			</AccordionSummary>
			<AccordionDetails>
				<Stack spacing={2}>
					{guild.characters.length > 0 && (
						<Section title={t("account.data.characters")}>
							<Stack spacing={0.5}>
								{guild.characters.map((char) => (
									<Box
										key={char.discordLink}
										sx={{ display: "flex", alignItems: "center", gap: 1 }}
									>
										{guild.member ? (
											<Link href={char.discordLink} target="_blank" rel="noopener">
												{char.charName?.capitalize() ?? t("characters.unnamed")}
											</Link>
										) : (
											<Typography
												variant="body2"
												sx={{
													color: "text.secondary",
													textDecoration: "wavy underline",
													textDecorationColor: "var(--mui-palette-secondary-secondary)",
												}}
											>
												{char.charName?.capitalize() ?? t("characters.unnamed")}
											</Typography>
										)}
										<Typography variant="caption" sx={{ color: "error.light" }}>
											{t("playground.import.characterStats", {
												count: char.stats?.length ?? 0,
											})}
										</Typography>
										{char.isPrivate && (
											<Chip label={t("account.data.private")} size="small" />
										)}
									</Box>
								))}
							</Stack>
						</Section>
					)}
					{attributes.length > 0 && (
						<Section title={t("account.data.attributes")}>
							<AttributeGrid attributes={attributes} />
						</Section>
					)}
					{snippets.length > 0 && (
						<Section title={t("account.data.snippets")}>
							<SnippetChips snippets={snippets} />
						</Section>
					)}
					{karma && (
						<Section title={t("karma.title")}>
							<Typography variant="body2">
								{[
									`${t("roll.success")} : ${karma.success}`,
									`${t("roll.failure")} : ${karma.failure}`,
									`${t("roll.critical.success")} : ${karma.criticalSuccess}`,
									`${t("roll.critical.failure")} : ${karma.criticalFailure}`,
								].join(" · ")}
							</Typography>
						</Section>
					)}
				</Stack>
			</AccordionDetails>
		</Accordion>
	);
}

/** The user's data on each server, current servers first. */
export default function GuildDataList({ guilds }: { guilds: GuildData[] }) {
	const { t } = useI18n();
	if (!guilds.length)
		return (
			<Typography variant="body2" color="text.secondary">
				{t("account.data.empty")}
			</Typography>
		);
	const groups = [
		{ key: "current" as const, items: guilds.filter((g) => g.member) },
		{ key: "left" as const, items: guilds.filter((g) => !g.member) },
	].filter((group) => group.items.length);

	return (
		<Stack spacing={3} sx={{ width: "100%" }}>
			{groups.map((group) => (
				<Box key={group.key}>
					<Typography variant="h6" sx={{ mb: 1 }}>
						{t(`account.data.servers.${group.key}`)}
					</Typography>
					{group.key === "left" && (
						<Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
							{t("account.data.servers.leftHint")}
						</Typography>
					)}
					<Stack spacing={1.5}>
						{group.items.map((guild) => (
							<GuildAccordion key={guild.id} guild={guild} />
						))}
					</Stack>
				</Box>
			))}
		</Stack>
	);
}
