import "uniformize";

import { rollSummary, validateCustomFormula } from "@dicelette/core";
import { ln } from "@dicelette/localization";
import {
	applyCustomFormula,
	getExpression,
	isRolling,
	parseComparator,
	ResultAsText,
	rollCustomCriticalsFromDice,
	type Server,
} from "@dicelette/parse_result";
import { FileDownload, RestartAlt, Tune } from "@mui/icons-material";
import {
	Box,
	Button,
	Fab,
	Stack,
	Typography,
	useMediaQuery,
	useTheme,
} from "@mui/material";
import {
	AppTopBar,
	createFormItemId,
	DocsButton,
	toDiscordLocale,
	useI18n,
	useLocalStorageState,
} from "@shared";
import { useEffect, useMemo, useRef, useState } from "react";
import { errorMessage } from "../../features/edit-template/errorsTranslation";
import ConfigPanel, { type PendingStat } from "./ConfigPanel";
import {
	DEFAULT_OPTIONS,
	FAKE_AUTHOR_ID,
	FAKE_GUILD,
	FAKE_MESSAGEID,
	FAKE_SAVE_CHANNEL,
	HISTORY_LIMIT,
} from "./constants";
import DashboardButton from "./DashboardButton.tsx";
import ImportDialog, { type ImportedStats } from "./ImportDialog";
import NotationBar from "./NotationBar";
import ResultPanel from "./ResultPanel";
import RollHistory from "./RollHistory";
import SidePanel from "./SidePanel";
import { configFabSx, pageSx } from "./styles";
import type { HistoryEntry } from "./types";
import { buildCustomCriticals, buildStats, parseNumber, withStat } from "./utils";

export default function Playground() {
	const { t, locale } = useI18n();
	const [options, setOptions] = useLocalStorageState(
		"playground:options",
		DEFAULT_OPTIONS
	);
	const [history, setHistory] = useLocalStorageState<HistoryEntry[]>(
		"playground:history",
		[]
	);
	const {
		expression,
		pseudo,
		criticalSuccess,
		criticalFailure,
		charName,
		statName,
		customFormula,
		timestamp,
		disableCompare,
		sortOrder,
		sortPool,
		showContext,
		showSaveLink,
		statistics,
		customCriticals,
		rollDisplay,
		panelOpen,
	} = options;
	const [pendingStat, setPendingStat] = useState<PendingStat>({ name: "", value: "" });
	const desktop = useMediaQuery(useTheme().breakpoints.up("md"));
	const [mobileOpen, setMobileOpen] = useState(false);
	const [importOpen, setImportOpen] = useState(false);

	// Roll inputs are snapshotted only on "Roll", so editing options re-formats without re-rolling.
	const [rollInput, setRollInput] = useState(() => ({
		nonce: 0,
		expression,
		customFormula,
		disableCompare,
		sort: sortOrder,
		sortPool,
		statistics,
	}));

	const doRoll = (value = expression) => {
		const stats = withStat(statistics, pendingStat.name, pendingStat.value);
		if (pendingStat.name.trim()) {
			setOptions((o) => ({ ...o, statistics: stats }));
			setPendingStat({ name: "", value: "" });
		}
		setRollInput((r) => ({
			nonce: r.nonce + 1,
			expression: value,
			customFormula,
			disableCompare,
			sort: sortOrder,
			sortPool,
			statistics: stats,
		}));
	};

	// The actual (random) roll. Reused as the bot does for free-text rolls:
	// isRolling handles inline opposition, comments, criticals and disableCompare.
	// Driven by `rollInput`, which only changes when "Roll" is pressed — so typing
	// in the dice/formula fields, or editing a display option below, never re-rolls.
	const rolled = useMemo(() => {
		let content = rollInput.expression.trim();
		if (!content) return { kind: "empty" as const };
		const lang = toDiscordLocale(locale);
		const ul = ln(lang);
		try {
			// Custom formula: a mathjs expression where `$` stands for each `[value]`
			// bracket in the dice (e.g. dice `1d20<=[15]` + formula `$-2` → `1d20<=13`).
			const formula = rollInput.customFormula.trim();
			if (formula) {
				const valid = validateCustomFormula(formula);
				if (!valid.ok)
					return {
						kind: "error" as const,
						message: t("config.fields.customFormulaInvalid", {
							error: "error" in valid ? String(valid.error) : "",
						}),
					};
				// Free-text mode has no "expression" option, so `{exp}`/`{exp||X}` macros (e.g. inside a
				// custom-formula `[...]` bracket) can only fall back to their default value here.
				content = getExpression(content, "0").dice;
				content = applyCustomFormula(content, formula);
			}
			// User statistics referenced via `$name`, substituted like the bot (e.g. `1d20+$force` → `1d20+3`);
			// snapshotted, so editing a stat value only applies on the next roll.
			const { stats, statsName } = buildStats(rollInput.statistics);
			const userData = statsName.length ? { stats, template: {} } : undefined;
			const isRoll = isRolling(
				content,
				userData,
				statsName.length ? statsName : undefined,
				false,
				rollInput.disableCompare,
				rollInput.sort,
				ul,
				undefined,
				rollInput.sortPool
			);
			if (!isRoll?.result) return { kind: "invalid" as const };
			return {
				kind: "ok" as const,
				content,
				lang,
				isRoll,
				// Criticals written inline in the dice (`{cs:}{cf:}`); the list-based
				// ones are merged in the format memo so editing them doesn't re-roll.
				diceCriticals:
					rollCustomCriticalsFromDice(
						content,
						ul,
						undefined,
						userData?.stats,
						rollInput.sort
					) ?? {},
				opposition: parseComparator(
					content,
					userData?.stats,
					isRoll.infoRoll,
					rollInput.sort
				),
			};
		} catch (e) {
			return {
				kind: "error" as const,
				message: errorMessage(e, locale) ?? String(e),
			};
		}
	}, [rollInput, locale, t]);

	// Re-formats the current roll whenever a display option changes (no re-roll).
	const { output, error } = useMemo(() => {
		if (rolled.kind === "empty") return { output: "", error: false };
		if (rolled.kind === "invalid")
			return { output: t("playground.result.invalid"), error: true };
		if (rolled.kind === "error") return { output: rolled.message, error: true };
		try {
			const success = parseNumber(criticalSuccess);
			const failure = parseNumber(criticalFailure);
			const critical =
				success !== undefined || failure !== undefined ? { success, failure } : undefined;
			const autoStat = rolled.isRoll.infoRoll;
			const statSource = statName.trim() || autoStat;
			const infoRoll = statSource
				? { name: statSource, standardized: statSource.standardize() }
				: undefined;
			const merged = {
				...rolled.diceCriticals,
				...buildCustomCriticals(customCriticals),
			};
			const customCritical = Object.keys(merged).length ? merged : undefined;
			const data: Server = {
				lang: rolled.lang,
				config: { timestamp, rollDisplay },
				dice: rolled.content,
			};
			const formatter = new ResultAsText(
				rolled.isRoll.result,
				data,
				critical,
				charName.trim() || undefined,
				infoRoll,
				customCritical,
				rolled.opposition,
				rolled.isRoll.statsPerSegment
			);
			const contextArg:
				| { guildId: string; channelId: string; messageId: string }
				| string
				| undefined = showSaveLink
				? `<#${FAKE_SAVE_CHANNEL}>`
				: showContext
					? {
							guildId: FAKE_GUILD,
							channelId: FAKE_SAVE_CHANNEL,
							messageId: FAKE_MESSAGEID,
						}
					: undefined;
			const message = formatter.error
				? formatter.output
				: formatter.onMessageSend(contextArg, FAKE_AUTHOR_ID).trimStart();
			return { output: message, error: !!formatter.error };
		} catch (e) {
			return { output: errorMessage(e, locale) ?? String(e), error: true };
		}
	}, [
		locale,
		rolled,
		criticalSuccess,
		criticalFailure,
		charName,
		statName,
		customCriticals,
		timestamp,
		showContext,
		showSaveLink,
		rollDisplay,
		t,
	]);

	const result = rolled.kind === "ok" ? rolled.isRoll.result : undefined;
	const summary = useMemo(() => {
		const rolls = result?.rolls;
		if (!rolls?.length) return undefined;
		const summaries = rolls.map(rollSummary);
		return { ...summaries[0], total: summaries.map((s) => s.total).join(" · ") };
	}, [result]);

	const lastNonce = useRef(rollInput.nonce);
	useEffect(() => {
		if (lastNonce.current === rollInput.nonce) return;
		lastNonce.current = rollInput.nonce;
		const value = rollInput.expression.trim();
		if (!value) return;
		const entry: HistoryEntry = {
			id: createFormItemId(),
			expression: value,
			total: summary?.total,
			error: rolled.kind !== "ok" || error,
			at: Date.now(),
		};
		setHistory((h) => [entry, ...h].slice(0, HISTORY_LIMIT));
	}, [rollInput, summary, rolled.kind, error, setHistory]);

	const setExpression = (value: string) =>
		setOptions((o) => ({ ...o, expression: value }));
	const pseudoName = pseudo.trim() || t("playground.options.pseudoDefault");
	const resetOptions = () =>
		setOptions((o) => ({
			...DEFAULT_OPTIONS,
			expression: o.expression,
			open: o.open,
			panelOpen: o.panelOpen,
		}));
	const importStats = ({ stats, charName }: ImportedStats, replace: boolean) =>
		setOptions((o) => ({
			...o,
			statistics: replace ? stats : { ...o.statistics, ...stats },
			charName: charName ?? o.charName,
		}));
	const configPanel = (
		<ConfigPanel
			options={options}
			setOptions={setOptions}
			pendingStat={pendingStat}
			setPendingStat={setPendingStat}
			onImport={() => setImportOpen(true)}
		/>
	);

	const title = "Dicelette Playground";
	const description =
		"Try the Dicelette dice parser live: roll dice, tweak the options and preview exactly how results appear on Discord.";

	return (
		<Box className="min-h-screen flex flex-col">
			<meta charSet="UTF-8" />
			<meta
				name="viewport"
				content="width=device-width, initial-scale=1.0, viewport-fit=cover"
			/>
			<title>Dicelette Playground</title>
			<meta name="description" content={description} />
			<meta property="og:title" content={title} />
			<meta name="twitter:title" content={title} />
			<meta property="og:description" content={description} />
			<AppTopBar
				logoHref="/playground"
				title={t("playground.title")}
				leadingNav={
					<>
						<DocsButton />
						<DashboardButton />
					</>
				}
			/>
			<Box sx={[pageSx, !desktop && { pb: 12 }]}>
				<Box sx={{ py: 3 }}>
					<Typography variant="h4" component="h1" sx={{ fontWeight: 700 }}>
						{t("playground.title")}
					</Typography>
					<Typography variant="body2" sx={{ color: "text.secondary" }}>
						{t("playground.subtitle")}
					</Typography>
				</Box>
				<Stack spacing={2}>
					<NotationBar expression={expression} onChange={setExpression} onRoll={doRoll} />
					{desktop && (
						<Box sx={{ display: "flex", gap: 1 }}>
							<Button
								size="small"
								color="inherit"
								variant="outlined"
								startIcon={<Tune fontSize="small" />}
								onClick={() => setOptions((o) => ({ ...o, panelOpen: !o.panelOpen }))}
								sx={{ textTransform: "none", borderColor: "divider" }}
							>
								{t(panelOpen ? "playground.config.collapse" : "playground.config.expand")}
							</Button>
							{panelOpen && (
								<Button
									size="small"
									color="inherit"
									startIcon={<RestartAlt fontSize="small" />}
									onClick={resetOptions}
								>
									{t("playground.config.reset")}
								</Button>
							)}
							<Button
								size="small"
								color="inherit"
								startIcon={<FileDownload fontSize="small" />}
								onClick={() => setImportOpen(true)}
							>
								{t("playground.import.button")}
							</Button>
						</Box>
					)}
					<Box
						sx={{
							display: "grid",
							gap: 2,
							alignItems: "start",
							gridTemplateColumns: {
								xs: "minmax(0, 1fr)",
								md: desktop && panelOpen ? "340px minmax(0, 1fr)" : "minmax(0, 1fr)",
							},
						}}
					>
						{desktop && panelOpen && (
							<Box
								sx={{
									position: "sticky",
									top: 16,
									maxHeight: "calc(100vh - 32px)",
									overflowY: "auto",
								}}
							>
								{configPanel}
							</Box>
						)}
						<Stack spacing={2} sx={{ minWidth: 0 }}>
							<ResultPanel
								output={output}
								error={error}
								summary={summary}
								mentions={{ [FAKE_AUTHOR_ID]: pseudoName }}
							/>
							<RollHistory
								entries={history}
								onRestore={setExpression}
								onReroll={(value) => {
									setExpression(value);
									doRoll(value);
								}}
								onClear={() => setHistory([])}
							/>
						</Stack>
					</Box>
				</Stack>
			</Box>
			{!desktop && (
				<Fab
					variant="extended"
					color="primary"
					aria-expanded={mobileOpen}
					onClick={() => setMobileOpen(true)}
					sx={configFabSx}
				>
					<Tune sx={{ mr: 1 }} />
					{t("playground.config.title")}
				</Fab>
			)}
			<ImportDialog
				open={importOpen}
				onClose={() => setImportOpen(false)}
				onImport={importStats}
			/>
			{!desktop && (
				<SidePanel
					open={mobileOpen}
					onClose={() => setMobileOpen(false)}
					onReset={resetOptions}
				>
					{configPanel}
				</SidePanel>
			)}
		</Box>
	);
}
