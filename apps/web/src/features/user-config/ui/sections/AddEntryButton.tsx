import { Add } from "@mui/icons-material";
import { CircularProgress, IconButton, Tooltip } from "@mui/material";
import { useI18n } from "@shared";

const buttonSx = {
	bgcolor: "primary.main",
	color: "primary.contrastText",
	"&:hover": { bgcolor: "primary.dark" },
	"&.Mui-disabled": { bgcolor: "action.disabledBackground" },
} as const;

export default function AddEntryButton({
	adding,
	disabled,
	onClick,
}: {
	adding: boolean;
	disabled: boolean;
	onClick: () => void;
}) {
	const { t } = useI18n();
	return (
		<Tooltip title={t("common.add")}>
			<span>
				<IconButton
					aria-label={t("common.add")}
					onClick={onClick}
					disabled={adding || disabled}
					sx={buttonSx}
				>
					{adding ? <CircularProgress size={20} /> : <Add />}
				</IconButton>
			</span>
		</Tooltip>
	);
}
