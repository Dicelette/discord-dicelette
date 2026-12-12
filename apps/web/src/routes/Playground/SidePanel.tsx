import { Close, RestartAlt } from "@mui/icons-material";
import { Box, Button, Drawer, IconButton, Tooltip, Typography } from "@mui/material";
import { useI18n } from "@shared";
import type { ReactNode } from "react";
import { PANEL_WIDTH, sidePanelAsideSx, sidePanelHeaderSx, sidePanelSx } from "./styles";

interface Props {
	open: boolean;
	desktop: boolean;
	onClose: () => void;
	onReset: () => void;
	children: ReactNode;
}

export default function SidePanel({ open, desktop, onClose, onReset, children }: Props) {
	const { t } = useI18n();
	const content = (
		<Box sx={sidePanelSx}>
			<Box sx={sidePanelHeaderSx}>
				<Typography variant="h6" component="h2" sx={{ fontWeight: 600, flexGrow: 1 }}>
					{t("playground.config.title")}
				</Typography>
				<Button
					size="small"
					color="inherit"
					startIcon={<RestartAlt fontSize="small" />}
					onClick={onReset}
				>
					{t("playground.config.reset")}
				</Button>
				<Tooltip title={t("playground.config.collapse")}>
					<IconButton
						size="small"
						aria-label={t("playground.config.collapse")}
						onClick={onClose}
					>
						<Close fontSize="small" />
					</IconButton>
				</Tooltip>
			</Box>
			<Box sx={{ p: 2, overflowY: "auto", flexGrow: 1 }}>{children}</Box>
		</Box>
	);

	if (desktop)
		return open ? (
			<Box component="aside" sx={sidePanelAsideSx}>
				{content}
			</Box>
		) : null;

	return (
		<Drawer
			anchor="right"
			open={open}
			onClose={onClose}
			slotProps={{ paper: { sx: { width: { xs: "100%", sm: PANEL_WIDTH } } } }}
		>
			{content}
		</Drawer>
	);
}
