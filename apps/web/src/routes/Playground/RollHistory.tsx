import { DeleteSweepOutlined, History, Replay } from "@mui/icons-material";
import {
	Box,
	Button,
	Chip,
	IconButton,
	List,
	ListItemButton,
	Paper,
	Tooltip,
	Typography,
} from "@mui/material";
import { useI18n } from "@shared";
import { monoSx, panelHeaderSx, paperSx } from "./styles";
import type { HistoryEntry } from "./types";

interface Props {
	entries: HistoryEntry[];
	onRestore: (expression: string) => void;
	onReroll: (expression: string) => void;
	onClear: () => void;
}

export default function RollHistory({ entries, onRestore, onReroll, onClear }: Props) {
	const { t, locale } = useI18n();
	const time = new Intl.DateTimeFormat(locale, { timeStyle: "medium" });

	return (
		<Paper variant="outlined" sx={paperSx}>
			<Box sx={panelHeaderSx}>
				<Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
					<History fontSize="small" />
					<Typography variant="h6">{t("playground.history.title")}</Typography>
					<Chip
						size="small"
						label={t(
							entries.length === 1
								? "playground.history.countOne"
								: "playground.history.count",
							{ count: entries.length }
						)}
					/>
				</Box>
				<Button
					size="small"
					color="inherit"
					startIcon={<DeleteSweepOutlined fontSize="small" />}
					onClick={onClear}
					disabled={!entries.length}
					sx={{ textTransform: "none" }}
				>
					{t("playground.history.clear")}
				</Button>
			</Box>
			{entries.length ? (
				<List dense disablePadding sx={{ maxHeight: 320, overflowY: "auto", mx: -1 }}>
					{entries.map((entry) => (
						<Box key={entry.id} sx={{ display: "flex", alignItems: "center" }}>
							<Tooltip title={t("playground.history.restore")} placement="top-start">
								<ListItemButton
									onClick={() => onRestore(entry.expression)}
									sx={{ borderRadius: 1, gap: 2 }}
								>
									<Typography
										variant="caption"
										sx={{ color: "text.secondary", fontVariantNumeric: "tabular-nums" }}
									>
										{time.format(entry.at)}
									</Typography>
									<Typography
										sx={{ ...monoSx, flex: 1, minWidth: 0 }}
										noWrap
										color={entry.error ? "error" : undefined}
									>
										{entry.expression}
									</Typography>
									{entry.total && (
										<Typography
											sx={{ fontWeight: 700, fontVariantNumeric: "tabular-nums" }}
										>
											{entry.total}
										</Typography>
									)}
								</ListItemButton>
							</Tooltip>
							<Tooltip title={t("playground.history.reroll")}>
								<IconButton size="small" onClick={() => onReroll(entry.expression)}>
									<Replay fontSize="small" />
								</IconButton>
							</Tooltip>
						</Box>
					))}
				</List>
			) : (
				<Typography variant="body2" sx={{ color: "text.secondary" }}>
					{t("playground.history.empty")}
				</Typography>
			)}
		</Paper>
	);
}
