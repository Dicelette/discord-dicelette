import type { RollSummary } from "@dicelette/core";
import { Check, ContentCopy, InfoOutlined } from "@mui/icons-material";
import { Box, IconButton, Paper, Tab, Tabs, Tooltip, Typography } from "@mui/material";
import { DiscordMarkdown, useI18n } from "@shared";
import { useState } from "react";
import { FAKE_SAVE_CHANNEL } from "./constants";
import { boxBaseSx, codeBoxSx, panelHeaderSx, paperSx, statCellSx } from "./styles";

type TabKey = "preview" | "markdown" | "data";

interface Props {
	output: string;
	error: boolean;
	data?: string;
	summary?: Omit<RollSummary, "total"> & { total: string };
	mentions: Record<string, string>;
}

const STATS = ["total", "min", "max", "average"] as const;

export default function ResultPanel({ output, error, data, summary, mentions }: Props) {
	const { t } = useI18n();
	const [tab, setTab] = useState<TabKey>("preview");
	const [copied, setCopied] = useState(false);
	const copyText = tab === "data" ? data : output;

	const handleCopy = async () => {
		if (!copyText) return;
		try {
			await navigator.clipboard.writeText(copyText);
			setCopied(true);
			setTimeout(() => setCopied(false), 1500);
		} catch {
			// Clipboard may be unavailable (insecure context).
		}
	};

	const empty = (
		<Typography variant="body2" sx={{ color: "text.secondary" }}>
			{t("playground.result.empty")}
		</Typography>
	);

	return (
		<Paper variant="outlined" sx={paperSx}>
			<Box sx={panelHeaderSx}>
				<Typography variant="h6">{t("playground.resultTitle")}</Typography>
				<Tooltip
					title={t(copied ? "playground.result.copied" : "playground.result.copy")}
				>
					<span>
						<IconButton size="small" onClick={handleCopy} disabled={!copyText}>
							{copied ? (
								<Check fontSize="small" color="success" />
							) : (
								<ContentCopy fontSize="small" />
							)}
						</IconButton>
					</span>
				</Tooltip>
			</Box>
			<Tabs
				value={tab}
				onChange={(_, v: TabKey) => setTab(v)}
				sx={{ borderBottom: 1, borderColor: "divider", mb: 2, minHeight: 40 }}
			>
				{(["preview", "markdown", "data"] as const).map((key) => (
					<Tab
						key={key}
						value={key}
						label={t(`playground.tabs.${key}`)}
						sx={{ textTransform: "none", minHeight: 40 }}
					/>
				))}
			</Tabs>
			{tab === "preview" && (
				<Box sx={{ ...boxBaseSx, ...(error ? { color: "error.main" } : {}) }}>
					{output ? (
						<DiscordMarkdown
							content={output}
							mentions={mentions}
							threads={{ [FAKE_SAVE_CHANNEL]: "Playground Thread" }}
						/>
					) : (
						empty
					)}
				</Box>
			)}
			{tab === "markdown" && (
				<Box component="pre" sx={codeBoxSx}>
					{output || empty}
				</Box>
			)}
			{tab === "data" && (
				<Box component="pre" sx={{ ...codeBoxSx, maxHeight: 420 }}>
					{data || empty}
				</Box>
			)}
			<Box
				sx={{
					display: "grid",
					gridTemplateColumns: { xs: "repeat(2, 1fr)", sm: "repeat(4, 1fr)" },
					gap: "1px",
					mt: 2,
					borderRadius: 1,
					overflow: "hidden",
					bgcolor: "divider",
					border: 1,
					borderColor: "divider",
				}}
			>
				{STATS.map((key) => (
					<Box key={key} sx={statCellSx}>
						<Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
							<Typography variant="caption" sx={{ color: "text.secondary" }}>
								{t(`playground.stats.${key}`)}
							</Typography>
							{key !== "total" && (
								<Tooltip title={t(`playground.stats.${key}Hint`)}>
									<InfoOutlined sx={{ fontSize: 14, color: "text.disabled" }} />
								</Tooltip>
							)}
						</Box>
						<Typography
							variant="h6"
							sx={{ fontVariantNumeric: "tabular-nums", wordBreak: "break-word" }}
						>
							{summary?.[key] ?? "—"}
						</Typography>
					</Box>
				))}
			</Box>
		</Paper>
	);
}
