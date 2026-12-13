import { Avatar, Box, Typography } from "@mui/material";

export function guildIconUrl(guildId: string, icon: string | null | undefined) {
	return icon ? `https://cdn.discordapp.com/icons/${guildId}/${icon}.png` : null;
}

export default function GuildHeader({
	guildId,
	name,
	icon,
	size = "large",
	subtitle,
}: {
	guildId: string;
	name: string;
	icon: string | null | undefined;
	size?: "large" | "small";
	subtitle?: string;
}) {
	const large = size === "large";
	return (
		<Box sx={{ display: "flex", alignItems: "center", gap: 1.5, minWidth: 0 }}>
			<Avatar
				src={guildIconUrl(guildId, icon) ?? undefined}
				alt={name}
				sx={{ width: large ? 44 : 36, height: large ? 44 : 36, bgcolor: "primary.main" }}
			>
				{name[0]?.toUpperCase()}
			</Avatar>
			<Box sx={{ minWidth: 0 }}>
				<Typography variant={large ? "h4" : "h5"} noWrap sx={{ fontWeight: 700 }}>
					{name}
				</Typography>
				{subtitle && (
					<Typography variant="body2" sx={{ color: "text.secondary" }}>
						{subtitle}
					</Typography>
				)}
			</Box>
		</Box>
	);
}
