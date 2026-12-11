import { Box } from "@mui/material";
import Typography from "@mui/material/Typography";
import type React from "react";
import { memo } from "react";

const sectionTitleSx = {
	mx: -3,
	mt: -3,
	mb: 2,
	px: 3,
	py: 1.5,
	borderBottom: "1px solid",
	borderColor: "divider",
	borderRadius: "var(--Paper-radius, 4px) var(--Paper-radius, 4px) 0 0",
	bgcolor: "action.hover",
	display: "flex",
	alignItems: "center",
	justifyContent: "space-between",
	gap: 1,
	minHeight: 52,
} as const;

interface Props {
	children: React.ReactNode;
	/** Buttons shown at the right of the title. */
	action?: React.ReactNode;
}

const SectionTitle = memo(({ children, action }: Props) => (
	<Box sx={sectionTitleSx}>
		<Typography
			variant="subtitle1"
			sx={{ fontWeight: 600, display: "flex", alignItems: "center", gap: 1 }}
		>
			{children}
		</Typography>
		{action && <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>{action}</Box>}
	</Box>
));
SectionTitle.displayName = "SectionTitle";

export default SectionTitle;
