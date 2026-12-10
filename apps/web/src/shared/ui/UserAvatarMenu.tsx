import LogoutIcon from "@mui/icons-material/Logout";
import ManageAccountsIcon from "@mui/icons-material/ManageAccounts";
import { Avatar, Box, ListItemIcon, Menu, MenuItem, Typography } from "@mui/material";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useI18n } from "../i18n";

const avatarBoxSx = {
	cursor: "pointer",
	px: 1.5,
	py: 0.5,
	borderRadius: 2,
	transition: "background 0.15s",
	"&:hover": { backgroundColor: "rgba(255,255,255,0.1)" },
	"&:active": { backgroundColor: "rgba(255,255,255,0.18)" },
} as const;

const usernameTypographySx = { display: { xs: "none", sm: "block" } } as const;
const avatarSizeSx = { width: 28, height: 28 } as const;

interface Props {
	username: string;
	avatarUrl: string;
	onLogout: () => void;
}

export default function UserAvatarMenu({ username, avatarUrl, onLogout }: Props) {
	const { t } = useI18n();
	const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
	const navigate = useNavigate();

	return (
		<>
			<Box
				className="flex items-center gap-2"
				onClick={(e) => setAnchorEl(e.currentTarget)}
				sx={avatarBoxSx}
			>
				<Typography variant="body2" sx={usernameTypographySx}>
					{username}
				</Typography>
				<Avatar src={avatarUrl} sx={avatarSizeSx} />
			</Box>
			<Menu
				anchorEl={anchorEl}
				open={Boolean(anchorEl)}
				onClose={() => setAnchorEl(null)}
				transformOrigin={{ horizontal: "right", vertical: "top" }}
				anchorOrigin={{ horizontal: "right", vertical: "bottom" }}
			>
				<MenuItem
					onClick={() => {
						navigate("/account");
						setAnchorEl(null);
					}}
				>
					<ListItemIcon>
						<ManageAccountsIcon fontSize="small" />
					</ListItemIcon>
					{t("account.menu")}
				</MenuItem>
				<MenuItem
					onClick={() => {
						onLogout();
						setAnchorEl(null);
					}}
				>
					<ListItemIcon>
						<LogoutIcon fontSize="small" />
					</ListItemIcon>
					{t("common.logout")}
				</MenuItem>
			</Menu>
		</>
	);
}
