import {
	Add,
	ArrowBack,
	Casino,
	ChevronRight,
	DeleteOutlined,
	ExpandMore,
	FileDownload,
	RestartAlt,
} from "@mui/icons-material";
import {
	Accordion,
	AccordionDetails,
	AccordionSummary,
	Box,
	Button,
	ButtonBase,
	Checkbox,
	Chip,
	FormControlLabel,
	IconButton,
	MenuItem,
	Paper,
	Stack,
	Switch,
	TextField,
	Tooltip,
	Typography,
} from "@mui/material";
import {
	type ComparisonSign,
	SIGN_OPTIONS,
	SortOrderSelect,
	SortPoolSelect,
	TransWithLink,
	useI18n,
} from "@shared";
import {
	type Dispatch,
	type ReactNode,
	type SetStateAction,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";
import FlagSymbolsFields from "../../features/guild-config/ui/FlagSymbolsFields";
import RollDisplayFields, {
	groupTitleSx,
} from "../../features/guild-config/ui/RollDisplayFields";
import { AttributeRow } from "../../features/user-config";
import {
	navListSx,
	navRowSx,
	slideSx,
	subPageHeaderSx,
	subPageSx,
	summarySx,
	summaryTitleSx,
} from "./styles";
import type {
	CustomCriticalEntry,
	PlaygroundOptions,
	SectionKey,
	SubPage,
} from "./types";
import { newCustomCritical, withStat } from "./utils";

export type PendingStat = { name: string; value: string };

interface Props {
	options: PlaygroundOptions;
	setOptions: Dispatch<SetStateAction<PlaygroundOptions>>;
	pendingStat: PendingStat;
	setPendingStat: Dispatch<SetStateAction<PendingStat>>;
	onImport: () => void;
}

export default function ConfigPanel({
	options,
	setOptions,
	pendingStat,
	setPendingStat,
	onImport,
}: Props) {
	const { t } = useI18n();
	const [page, setPage] = useState<SubPage | null>(null);
	const [direction, setDirection] = useState<"forward" | "back" | null>(null);
	const backRef = useRef<HTMLButtonElement>(null);
	const navRefs = useRef<Partial<Record<SubPage, HTMLButtonElement | null>>>({});
	const returnTo = useRef<SubPage | null>(null);
	const openPage = (next: SubPage | null) => {
		if (!next) returnTo.current = page;
		setDirection(next ? "forward" : "back");
		setPage(next);
	};
	// The focused control is unmounted on navigation: move focus to the new view.
	useEffect(() => {
		if (!direction) return;
		if (page) backRef.current?.focus();
		else if (returnTo.current) navRefs.current[returnTo.current]?.focus();
	}, [page, direction]);
	const {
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
		open,
	} = options;

	const update = useCallback(
		<K extends keyof PlaygroundOptions>(key: K, value: PlaygroundOptions[K]) =>
			setOptions((o) => ({ ...o, [key]: value })),
		[setOptions]
	);
	const updateCustomCritical = (id: string, patch: Partial<CustomCriticalEntry>) =>
		setOptions((o) => ({
			...o,
			customCriticals: o.customCriticals.map((c) =>
				c.id === id ? { ...c, ...patch } : c
			),
		}));
	const renameStat = (oldName: string, rawName: string): string | null => {
		const name = rawName.trim();
		if (!name) return t("template.errors.shared.emptyName");
		if (
			name !== oldName &&
			Object.keys(statistics).some((k) => k.toLowerCase() === name.toLowerCase())
		)
			return t("template.errors.shared.duplicateName");
		setOptions((o) => {
			const next: Record<string, string> = {};
			for (const [k, v] of Object.entries(o.statistics))
				next[k === oldName ? name : k] = v;
			return { ...o, statistics: next };
		});
		return null;
	};
	const setStatValue = (name: string, value: string) =>
		setOptions((o) => ({ ...o, statistics: { ...o.statistics, [name]: value } }));
	const deleteStat = (name: string) =>
		setOptions((o) => {
			const next = { ...o.statistics };
			delete next[name];
			return { ...o, statistics: next };
		});
	const addStat = () => {
		if (!pendingStat.name.trim()) return;
		setOptions((o) => ({
			...o,
			statistics: withStat(o.statistics, pendingStat.name, pendingStat.value),
		}));
		setPendingStat({ name: "", value: "" });
	};

	const section = (key: SectionKey, children: ReactNode) => (
		<Accordion
			expanded={open[key]}
			onChange={(_, v) => setOptions((o) => ({ ...o, open: { ...o.open, [key]: v } }))}
			disableGutters
		>
			<AccordionSummary expandIcon={<ExpandMore />} sx={summarySx}>
				<Typography sx={summaryTitleSx}>{t(`playground.sections.${key}`)}</Typography>
			</AccordionSummary>
			<AccordionDetails>
				<Stack spacing={2}>{children}</Stack>
			</AccordionDetails>
		</Accordion>
	);

	const switchRow = (label: string, checked: boolean, onChange: (v: boolean) => void) => (
		<FormControlLabel
			control={<Switch checked={checked} onChange={(e) => onChange(e.target.checked)} />}
			label={label}
		/>
	);

	const subPages: Record<SubPage, ReactNode> = {
		statistics: (
			<>
				<Typography variant="body2" sx={{ color: "text.secondary" }}>
					{t("playground.statistics.helper")}
				</Typography>
				<Stack direction="row" spacing={1}>
					<Button
						size="small"
						variant="outlined"
						startIcon={<FileDownload fontSize="small" />}
						onClick={onImport}
					>
						{t("playground.import.button")}
					</Button>
					<Button
						size="small"
						color="inherit"
						startIcon={<RestartAlt fontSize="small" />}
						disabled={!Object.keys(statistics).length}
						onClick={() => setOptions((o) => ({ ...o, statistics: {} }))}
					>
						{t("playground.config.reset")}
					</Button>
				</Stack>
				{Object.entries(statistics).map(([name, value]) => (
					<AttributeRow
						key={name}
						name={name}
						value={value}
						allData={statistics}
						onRename={renameStat}
						onValueChange={setStatValue}
						onDelete={deleteStat}
					/>
				))}
				<Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
					<TextField
						label={t("template.name")}
						value={pendingStat.name}
						onChange={(e) => setPendingStat((p) => ({ ...p, name: e.target.value }))}
						onKeyDown={(e) => e.key === "Enter" && addStat()}
						size="small"
						sx={{ flex: 2 }}
					/>
					<TextField
						label={t("userConfig.attrValue")}
						value={pendingStat.value}
						onChange={(e) => setPendingStat((p) => ({ ...p, value: e.target.value }))}
						onKeyDown={(e) => e.key === "Enter" && addStat()}
						size="small"
						sx={{ flex: 1 }}
					/>
					<Tooltip title={t("common.add")}>
						<span>
							<IconButton onClick={addStat} disabled={!pendingStat.name.trim()}>
								<Add fontSize="small" />
							</IconButton>
						</span>
					</Tooltip>
				</Stack>
			</>
		),
		customCriticals: (
			<>
				{customCriticals.length === 0 && (
					<Typography variant="body2" sx={{ color: "text.secondary" }}>
						{t("playground.customCriticals.empty")}
					</Typography>
				)}
				{customCriticals.map((cc) => (
					<Stack
						key={cc.id}
						spacing={1}
						sx={{ pb: 1, borderBottom: 1, borderColor: "divider" }}
					>
						<Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
							<TextField
								label={t("template.name")}
								value={cc.name}
								onChange={(e) => updateCustomCritical(cc.id, { name: e.target.value })}
								size="small"
								sx={{ flex: 1 }}
							/>
							<Tooltip title={t("playground.onNaturalDice")}>
								<Checkbox
									checked={cc.onNaturalDice}
									onChange={(e) =>
										updateCustomCritical(cc.id, { onNaturalDice: e.target.checked })
									}
									icon={<Casino fontSize="small" color="disabled" />}
									checkedIcon={<Casino fontSize="small" color="primary" />}
								/>
							</Tooltip>
							<IconButton
								aria-label={t("template.delete")}
								onClick={() =>
									setOptions((o) => ({
										...o,
										customCriticals: o.customCriticals.filter((c) => c.id !== cc.id),
									}))
								}
							>
								<DeleteOutlined fontSize="small" />
							</IconButton>
						</Stack>
						<Stack direction="row" spacing={1}>
							<TextField
								select
								label={t("template.sign")}
								value={cc.sign}
								onChange={(e) =>
									updateCustomCritical(cc.id, {
										sign: e.target.value as ComparisonSign,
									})
								}
								size="small"
								sx={{ minWidth: 80 }}
							>
								{SIGN_OPTIONS.map((s) => (
									<MenuItem key={s} value={s}>
										{s}
									</MenuItem>
								))}
							</TextField>
							<TextField
								label={t("template.formula")}
								value={cc.formula}
								onChange={(e) => updateCustomCritical(cc.id, { formula: e.target.value })}
								size="small"
								sx={{ flex: 1 }}
							/>
						</Stack>
					</Stack>
				))}
			</>
		),
		display: (
			<>
				<RollDisplayFields
					compact
					value={rollDisplay}
					onChange={(value) => update("rollDisplay", value)}
					hideLabels={disableCompare}
					hideFlagSymbols
				/>
			</>
		),
		flagSymbols: (
			<FlagSymbolsFields
				expanded
				compact
				value={rollDisplay.flagSymbols}
				onChange={(flagSymbols) => update("rollDisplay", { ...rollDisplay, flagSymbols })}
			/>
		),
		links: (
			<>
				<Typography variant="subtitle2" sx={groupTitleSx}>
					{t("config.rollDisplay.groups.logs")}
				</Typography>
				{switchRow(t("playground.options.timestamp"), timestamp, (v) =>
					update("timestamp", v)
				)}
				<Typography variant="subtitle2" sx={groupTitleSx}>
					{t("playground.sections.contextLinks")}
				</Typography>
				{switchRow(t("playground.options.context"), showContext, (v) =>
					setOptions((o) => ({
						...o,
						showContext: v,
						showSaveLink: v ? false : o.showSaveLink,
					}))
				)}
				{switchRow(t("playground.options.saveLink"), showSaveLink, (v) =>
					setOptions((o) => ({
						...o,
						showSaveLink: v,
						showContext: v ? false : o.showContext,
					}))
				)}
			</>
		),
	};

	const navRow = (key: SubPage, count?: number) => (
		<ButtonBase
			key={key}
			ref={(el) => {
				navRefs.current[key] = el;
			}}
			onClick={() => openPage(key)}
			sx={[summarySx, navRowSx]}
		>
			<Typography sx={[summaryTitleSx, { flex: 1 }]}>
				{t(`playground.sections.${key}`)}
			</Typography>
			{!!count && <Chip size="small" label={count} sx={{ mr: 1 }} />}
			<ChevronRight />
		</ButtonBase>
	);

	const subPageAction: Partial<Record<SubPage, ReactNode>> = {
		customCriticals: (
			<Button
				size="small"
				startIcon={<Add />}
				onClick={() =>
					setOptions((o) => ({
						...o,
						customCriticals: [...o.customCriticals, newCustomCritical()],
					}))
				}
			>
				{t("common.add")}
			</Button>
		),
	};

	if (page)
		return (
			<Paper key={page} sx={[subPageSx, slideSx(direction)]}>
				<Stack spacing={2}>
					<Box>
						<Button
							ref={backRef}
							size="small"
							color="inherit"
							startIcon={<ArrowBack fontSize="small" />}
							onClick={() => openPage(null)}
							sx={{ ml: -1 }}
						>
							{t("playground.config.back")}
						</Button>
						<Box sx={subPageHeaderSx}>
							<Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
								{t(`playground.sections.${page}`)}
							</Typography>
							{subPageAction[page]}
						</Box>
					</Box>
					{subPages[page]}
				</Stack>
			</Paper>
		);

	return (
		<Stack key="main" spacing={1.5} sx={slideSx(direction)}>
			{section(
				"general",
				<>
					<TextField
						size="small"
						label={t("config.fields.customFormula")}
						placeholder="$ * 2"
						value={customFormula}
						onChange={(e) => update("customFormula", e.target.value)}
						helperText={
							<TransWithLink
								i18nKey="playground.options.customFormulaHelper"
								href="https://mathjs.org"
								linkText="Mathjs"
							/>
						}
						fullWidth
					/>
					<SortOrderSelect value={sortOrder} onChange={(v) => update("sortOrder", v)} />
					<SortPoolSelect
						value={sortPool}
						onChange={(v) => update("sortPool", v ?? undefined)}
					/>
					{switchRow(t("playground.options.disableCompare"), disableCompare, (v) =>
						update("disableCompare", v)
					)}
				</>
			)}

			{section(
				"character",
				<>
					<TextField
						size="small"
						label={t("playground.options.pseudo")}
						placeholder={t("playground.options.pseudoDefault")}
						value={pseudo}
						onChange={(e) => update("pseudo", e.target.value)}
						fullWidth
					/>
					<TextField
						size="small"
						label={t("playground.options.charName")}
						value={charName}
						onChange={(e) => update("charName", e.target.value)}
						fullWidth
					/>
					<TextField
						size="small"
						label={t("playground.options.statName")}
						value={statName}
						onChange={(e) => update("statName", e.target.value)}
						fullWidth
					/>
				</>
			)}

			{section(
				"criticals",
				<>
					<Stack direction="row" spacing={1}>
						<TextField
							size="small"
							label={t("roll.critical.success")}
							value={criticalSuccess}
							onChange={(e) => update("criticalSuccess", e.target.value)}
							type="number"
							fullWidth
						/>
						<TextField
							size="small"
							label={t("roll.critical.failure")}
							value={criticalFailure}
							onChange={(e) => update("criticalFailure", e.target.value)}
							type="number"
							fullWidth
						/>
					</Stack>
					<Typography
						variant="caption"
						sx={{ color: "text.secondary", mt: "4px !important" }}
					>
						{t("playground.onNaturalDice")}
					</Typography>
				</>
			)}
			<Paper sx={navListSx}>
				{navRow("statistics", Object.keys(statistics).length)}
				{navRow("customCriticals", customCriticals.length)}
				{navRow("display")}
				{navRow("flagSymbols", Object.keys(rollDisplay.flagSymbols ?? {}).length)}
				{navRow("links")}
			</Paper>
		</Stack>
	);
}
