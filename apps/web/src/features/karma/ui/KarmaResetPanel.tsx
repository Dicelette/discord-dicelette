import type { ApiKarmaEntry } from "@dicelette/api";
import { karmaApi } from "@dicelette/api";
import { ExpandMore, RestartAlt, WarningAmber } from "@mui/icons-material";
import {
	Accordion,
	AccordionDetails,
	AccordionSummary,
	Autocomplete,
	Box,
	Button,
	Dialog,
	DialogActions,
	DialogContent,
	DialogTitle,
	TextField,
	Typography,
} from "@mui/material";
import { useI18n } from "@shared";
import { useState } from "react";
import { useToast } from "../../../providers";

const dangerSx = {
	mt: 3,
	border: 1,
	borderColor: "error.main",
	"&::before": { display: "none" },
} as const;
const dangerSummarySx = {
	color: "error.main",
	"& .MuiAccordionSummary-content": { gap: 1 },
} as const;
const controlsRowSx = {
	display: "flex",
	alignItems: "stretch",
	gap: 1.5,
	mt: 1.5,
	flexWrap: "wrap",
} as const;
const searchFieldSx = { flex: "1 1 240px", minWidth: 200 } as const;
const buttonSx = { flexShrink: 0 } as const;

interface Props {
	guildId: string;
	isAdmin: boolean;
	users: ApiKarmaEntry[];
	onReset: () => void;
}

export default function KarmaResetPanel({ guildId, isAdmin, users, onReset }: Props) {
	const { t } = useI18n();
	const { enqueueToast } = useToast();
	const [target, setTarget] = useState<ApiKarmaEntry | null>(null);
	const [confirmOpen, setConfirmOpen] = useState(false);
	const [resetting, setResetting] = useState(false);

	const targetName = target?.displayName ?? target?.userId ?? null;

	const handleConfirm = async () => {
		setResetting(true);
		try {
			if (isAdmin && target) {
				await karmaApi.resetUser(guildId, target.userId);
			} else {
				await karmaApi.resetSelf(guildId);
			}
			enqueueToast(t("karma.reset.success"));
			setConfirmOpen(false);
			setTarget(null);
			onReset();
		} catch {
			enqueueToast(t("karma.reset.error"), "error");
		} finally {
			setResetting(false);
		}
	};

	const confirmDialog = (
		<Dialog open={confirmOpen} onClose={() => setConfirmOpen(false)}>
			<DialogTitle>{t("karma.reset.confirmTitle")}</DialogTitle>
			<DialogContent>
				<Typography>
					{isAdmin && targetName
						? t("karma.reset.confirmBodyUser", { name: targetName })
						: t("karma.reset.confirmBodySelf")}
				</Typography>
			</DialogContent>
			<DialogActions>
				<Button onClick={() => setConfirmOpen(false)} disabled={resetting}>
					{t("common.cancel")}
				</Button>
				<Button
					color="error"
					variant="contained"
					onClick={handleConfirm}
					disabled={resetting}
				>
					{t("karma.reset.confirmButton")}
				</Button>
			</DialogActions>
		</Dialog>
	);

	return (
		<Accordion disableGutters elevation={0} sx={dangerSx}>
			<AccordionSummary expandIcon={<ExpandMore color="error" />} sx={dangerSummarySx}>
				<WarningAmber />
				<Typography sx={{ fontWeight: 600 }}>{t("karma.reset.title")}</Typography>
			</AccordionSummary>
			<AccordionDetails>
				{isAdmin ? (
					<Box sx={controlsRowSx}>
						<Autocomplete
							sx={searchFieldSx}
							size="small"
							options={users}
							getOptionLabel={(u) => u.displayName ?? u.userId}
							isOptionEqualToValue={(a, b) => a.userId === b.userId}
							value={target}
							onChange={(_e, newValue) => setTarget(newValue)}
							renderInput={(params) => (
								<TextField {...params} label={t("karma.reset.searchLabel")} />
							)}
						/>
						<Button
							sx={buttonSx}
							variant="outlined"
							color="error"
							startIcon={<RestartAlt />}
							disabled={!target}
							onClick={() => setConfirmOpen(true)}
						>
							{t("karma.reset.button")}
						</Button>
					</Box>
				) : (
					<Button
						variant="outlined"
						color="error"
						startIcon={<RestartAlt />}
						onClick={() => setConfirmOpen(true)}
					>
						{t("karma.reset.button")}
					</Button>
				)}
				{confirmDialog}
			</AccordionDetails>
		</Accordion>
	);
}
