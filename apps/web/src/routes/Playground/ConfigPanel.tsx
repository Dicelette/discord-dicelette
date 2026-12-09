import { SortOrder } from "@dicelette/core";
import { Add, Casino, DeleteOutlined, ExpandMore, RestartAlt } from "@mui/icons-material";
import {
	Accordion,
	AccordionDetails,
	AccordionSummary,
	Autocomplete,
	Box,
	Button,
	Checkbox,
	Divider,
	FormControlLabel,
	IconButton,
	MenuItem,
	Stack,
	Switch,
	TextField,
	Tooltip,
	Typography,
} from "@mui/material";
import { type ComparisonSign, SIGN_OPTIONS, TransWithLink, useI18n } from "@shared";
import {
	type Dispatch,
	type ReactNode,
	type SetStateAction,
	useCallback,
	useMemo,
} from "react";
import RollDisplayFields from "../../features/guild-config/ui/RollDisplayFields";
import { AttributeRow } from "../../features/user-config";
import { DEFAULT_OPTIONS, SORT_OPTIONS } from "./constants";
import { summarySx, summaryTitleSx } from "./styles";
import type { CustomCriticalEntry, PlaygroundOptions, SectionKey } from "./types";
import { newCustomCritical, withStat } from "./utils";

export type PendingStat = { name: string; value: string };

interface Props {
	options: PlaygroundOptions;
	setOptions: Dispatch<SetStateAction<PlaygroundOptions>>;
	pendingStat: PendingStat;
	setPendingStat: Dispatch<SetStateAction<PendingStat>>;
}

export default function ConfigPanel({
	options,
	setOptions,
	pendingStat,
	setPendingStat,
}: Props) {
	const { t } = useI18n();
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
	const reset = () =>
		setOptions((o) => ({
			...DEFAULT_OPTIONS,
			expression: o.expression,
			open: o.open,
			panelOpen: o.panelOpen,
		}));

	const sortOrders = useMemo(
		() => SORT_OPTIONS.map((o) => ({ value: o.value, label: t(o.labelKey) })),
		[t]
	);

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

	return (
		<Stack spacing={1.5}>
			<Box
				sx={{
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					minHeight: 40,
				}}
			>
				<Typography variant="subtitle1" sx={summaryTitleSx}>
					{t("playground.config.title")}
				</Typography>
				<Button
					size="small"
					color="inherit"
					startIcon={<RestartAlt fontSize="small" />}
					onClick={reset}
					sx={{ textTransform: "none" }}
				>
					{t("playground.config.reset")}
				</Button>
			</Box>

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
					<Autocomplete
						fullWidth
						size="small"
						options={sortOrders}
						getOptionLabel={(s) => s.label}
						value={sortOrders.find((s) => s.value === sortOrder) ?? null}
						onChange={(_, v) => update("sortOrder", v?.value ?? SortOrder.None)}
						renderInput={(params) => (
							<TextField
								{...params}
								label={t("config.fields.sortOrder")}
								slotProps={{
									...params.slotProps,
									htmlInput: { ...params.slotProps.htmlInput, readOnly: true },
								}}
							/>
						)}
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
				"statistics",
				<>
					<Typography variant="body2" sx={{ color: "text.secondary" }}>
						{t("playground.statistics.helper")}
					</Typography>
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
					<Box
						sx={{
							display: "flex",
							alignItems: "center",
							justifyContent: "space-between",
						}}
					>
						<Typography variant="subtitle2">{t("template.customCritical")}</Typography>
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
					</Box>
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
									onChange={(e) =>
										updateCustomCritical(cc.id, { formula: e.target.value })
									}
									size="small"
									sx={{ flex: 1 }}
								/>
							</Stack>
						</Stack>
					))}
				</>
			)}

			{section(
				"display",
				<>
					<RollDisplayFields
						compact
						value={rollDisplay}
						onChange={(value) => update("rollDisplay", value)}
						hideLabels={disableCompare}
						toggles={switchRow(t("playground.options.timestamp"), timestamp, (v) =>
							update("timestamp", v)
						)}
					/>
					<Divider />
					<Typography variant="subtitle2" sx={{ color: "text.secondary" }}>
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
			)}
		</Stack>
	);
}
