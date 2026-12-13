import type { ApiKarmaEntry } from "@dicelette/api";
import {
	ALL_KARMA_OPTIONS,
	filterByThreshold,
	type KarmaOption,
	type KarmaSortMode,
	sortKarmaEntries,
} from "@dicelette/utils";
import { Search, Share } from "@mui/icons-material";
import {
	Box,
	Collapse,
	IconButton,
	InputAdornment,
	MenuItem,
	Paper,
	TextField,
	ToggleButton,
	ToggleButtonGroup,
	Tooltip,
	Typography,
} from "@mui/material";
import { SectionTitle, useI18n } from "@shared";
import { useMemo, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import "uniformize";
import { buildKarmaLeaderboardShareHref, buildKarmaShareHref } from "../shareLink";
import KarmaCountCard from "./KarmaCountCard";
import KarmaLeaderboardRow from "./KarmaLeaderboardRow";

const TOP = 10;
const MAX_MATCHES = 25;
const panelPaperSx = { p: 3, mb: 3 } as const;
const controlsRowSx = {
	display: "flex",
	gap: 2,
	flexWrap: "wrap",
	alignItems: "center",
	mb: 1,
} as const;
const detailsSx = { px: 1.5, pb: 2 } as const;

function optionLabel(t: (key: string) => string, option: KarmaOption): string {
	switch (option) {
		case "total":
			return t("luckMeter.leaderboard.option.total");
		case "success":
			return t("roll.success");
		case "failure":
			return t("roll.failure");
		case "criticalSuccess":
			return t("roll.critical.success");
		case "criticalFailure":
			return t("roll.critical.failure");
	}
}

interface Props {
	guildId: string;
	users: ApiKarmaEntry[];
	initialOption?: KarmaOption;
	initialSortMode?: KarmaSortMode;
	initialThreshold?: number;
}

export default function KarmaLeaderboard({
	guildId,
	users,
	initialOption = "total",
	initialSortMode = "brut",
	initialThreshold = 0,
}: Props) {
	const { t } = useI18n();
	const [option, setOption] = useState<KarmaOption>(initialOption);
	const [sortMode, setSortMode] = useState<KarmaSortMode>(
		initialOption === "total" ? "brut" : initialSortMode
	);
	// Kept as raw text (not a number) so the field can be emptied while typing —
	// a controlled numeric value would snap back to "0" on every clear, making
	// it impossible to backspace the leading zero before typing a new number.
	const [thresholdText, setThresholdText] = useState(
		initialThreshold > 0 ? String(initialThreshold) : ""
	);
	const threshold = Math.max(0, Number(thresholdText) || 0);

	const [search, setSearch] = useState("");
	const [expanded, setExpanded] = useState<string | null>(null);
	const query = search.trim().toLowerCase();

	const sorted = useMemo(
		() => sortKarmaEntries(filterByThreshold(users, threshold), option, sortMode),
		[users, option, sortMode, threshold]
	);
	const ranked = useMemo(() => {
		const withRank = sorted.map((entry, i) => ({ entry, rank: i + 1 }));
		if (!query) return withRank.slice(0, TOP);
		return withRank
			.filter(
				({ entry }) =>
					(entry.displayName ?? "").subText(query) ||
					(entry.username ?? "").subText(query) ||
					entry.userId.includes(query)
			)
			.slice(0, MAX_MATCHES);
	}, [sorted, query]);

	const handleOptionChange = (value: KarmaOption) => {
		setOption(value);
		if (value === "total") setSortMode("brut");
	};

	return (
		<Paper sx={panelPaperSx}>
			<SectionTitle
				action={
					<Tooltip title={t("karma.leaderboard.share")}>
						<IconButton
							component={RouterLink}
							to={buildKarmaLeaderboardShareHref(guildId, option, sortMode, threshold)}
							target="_blank"
							rel="noopener noreferrer"
							size="small"
							aria-label={t("karma.leaderboard.share")}
						>
							<Share fontSize="small" />
						</IconButton>
					</Tooltip>
				}
			>
				{t("karma.leaderboard.title")}
			</SectionTitle>
			<Box sx={controlsRowSx}>
				<TextField
					size="small"
					placeholder={t("karma.searchPlaceholder")}
					value={search}
					onChange={(e) => setSearch(e.target.value)}
					slotProps={{
						input: {
							startAdornment: (
								<InputAdornment position="start">
									<Search fontSize="small" />
								</InputAdornment>
							),
						},
					}}
					sx={{ flex: 1, minWidth: 200 }}
				/>
				<TextField
					select
					size="small"
					label={t("karma.leaderboard.rankBy")}
					value={option}
					onChange={(e) => handleOptionChange(e.target.value as KarmaOption)}
					sx={{ minWidth: 170 }}
				>
					{ALL_KARMA_OPTIONS.map((opt) => (
						<MenuItem key={opt} value={opt}>
							{optionLabel(t, opt)}
						</MenuItem>
					))}
				</TextField>
				<ToggleButtonGroup
					size="small"
					exclusive
					value={sortMode}
					onChange={(_e, value: KarmaSortMode | null) => value && setSortMode(value)}
				>
					<ToggleButton value="brut">{t("luckMeter.leaderboard.sort.brut")}</ToggleButton>
					<ToggleButton value="ratio" disabled={option === "total"}>
						{t("luckMeter.leaderboard.sort.ratio")}
					</ToggleButton>
				</ToggleButtonGroup>
				<TextField
					type="number"
					size="small"
					label={t("karma.leaderboard.threshold")}
					value={thresholdText}
					onChange={(e) => {
						const raw = e.target.value;
						if (raw === "" || /^\d+$/.test(raw)) setThresholdText(raw);
					}}
					slotProps={{ htmlInput: { min: 0 } }}
					sx={{ width: 130 }}
				/>
			</Box>
			{ranked.length === 0 ? (
				<Typography sx={{ color: "text.secondary" }}>
					{t(query ? "karma.noSearchResults" : "karma.leaderboard.empty")}
				</Typography>
			) : (
				<Box>
					{ranked.map(({ entry, rank }) => (
						<Box key={entry.userId}>
							<KarmaLeaderboardRow
								rank={rank}
								entry={entry}
								option={option}
								sortMode={sortMode}
								expanded={expanded === entry.userId}
								onToggle={() =>
									setExpanded((id) => (id === entry.userId ? null : entry.userId))
								}
							/>
							<Collapse in={expanded === entry.userId} unmountOnExit>
								<Box sx={detailsSx}>
									<KarmaCountCard
										embedded
										displayName={entry.displayName}
										count={entry}
										shareHref={buildKarmaShareHref(guildId, entry.userId)}
									/>
								</Box>
							</Collapse>
						</Box>
					))}
				</Box>
			)}
		</Paper>
	);
}
