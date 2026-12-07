import { ROLL_FORMAT } from "@dicelette/core";
import { headerFormat } from "@dicelette/parse_result";
import type { RollDisplay, VerdictLabel } from "@dicelette/types";
import {
	Box,
	FormControlLabel,
	MenuItem,
	Switch,
	TextField,
	Typography,
} from "@mui/material";
import { useI18n } from "@shared";
import { useState } from "react";
import TemplateVariablesHelp from "./TemplateVariablesHelp";

const TOGGLES = ["hideNotation", "hideDetails", "hideHeaderCompare"] as const;
/** Bot translation used when a label is left empty. */
const LABELS: Record<VerdictLabel, string> = {
	success: "roll.success",
	failure: "roll.failure",
	criticalSuccess: "roll.critical.success",
	criticalFailure: "roll.critical.failure",
};
const CHOICES = {
	player: { key: "playerChoices", values: ["both", "character", "mention"] },
	commentPosition: { key: "commentChoices", values: ["line", "inline"] },
} as const;
const VERDICT_PLACEHOLDER = /\{\{\s*verdict\s*\}\}/;
const AUTHOR_PLACEHOLDER = /\{\{\s*(?:name|player|character)\s*\}\}/;

const warningSx = { "& .MuiFormHelperText-root": { color: "warning.main" } } as const;

export const missingAuthor = (template?: string) =>
	!!template?.trim() && !AUTHOR_PLACEHOLDER.test(template);

interface Props {
	value?: RollDisplay;
	onChange: (value: RollDisplay) => void;
	/** One column, for narrow panels. */
	compact?: boolean;
}

/** Roll display settings shared by the dashboard and the playground. */
export default function RollDisplayFields({ value = {}, onChange, compact }: Props) {
	const { t } = useI18n();
	const [advanced, setAdvanced] = useState(!!value.template);
	const [advancedHeader, setAdvancedHeader] = useState(!!value.headerTemplate);
	const set = <K extends keyof RollDisplay>(key: K, v: RollDisplay[K]) =>
		onChange({ ...value, [key]: v });
	const grid = (cols: string) => `grid grid-cols-1 ${compact ? "" : cols} gap-2`;
	const headerError = missingAuthor(value.headerTemplate);
	const noVerdict = !!value.template?.trim() && !VERDICT_PLACEHOLDER.test(value.template);

	return (
		<>
			<div className={grid("md:grid-cols-3")}>
				{TOGGLES.map((key) => (
					<FormControlLabel
						key={key}
						control={
							<Switch
								checked={!!value[key]}
								disabled={advanced && key !== "hideHeaderCompare"}
								onChange={(e) => set(key, e.target.checked)}
							/>
						}
						label={t(`config.rollDisplay.${key}`)}
					/>
				))}
			</div>

			<div className={grid("md:grid-cols-2 gap-4")}>
				{(Object.keys(LABELS) as VerdictLabel[]).map((key) => (
					<TextField
						key={key}
						size="small"
						label={t(`config.rollDisplay.labels.${key}`)}
						placeholder={t(LABELS[key])}
						value={value.labels?.[key] ?? ""}
						slotProps={{ htmlInput: { maxLength: 64 } }}
						onChange={(e) => set("labels", { ...value.labels, [key]: e.target.value })}
					/>
				))}
			</div>

			<Box>
				<FormControlLabel
					control={
						<Switch
							checked={advanced}
							onChange={(e) => {
								setAdvanced(e.target.checked);
								set("template", e.target.checked ? ROLL_FORMAT : "");
							}}
						/>
					}
					label={t("config.rollDisplay.advanced")}
				/>
				{advanced && (
					<TextField
						fullWidth
						size="small"
						label={t("config.rollDisplay.template")}
						helperText={t(
							noVerdict
								? "config.rollDisplay.templateNoVerdict"
								: "config.rollDisplay.templateHelper"
						)}
						sx={noVerdict ? warningSx : undefined}
						value={value.template ?? ""}
						slotProps={{
							htmlInput: { maxLength: 300 },
							input: { endAdornment: <TemplateVariablesHelp kind="line" /> },
						}}
						onChange={(e) => set("template", e.target.value)}
					/>
				)}
			</Box>

			<Typography variant="subtitle2">{t("config.rollDisplay.header")}</Typography>
			<div className={grid("md:grid-cols-2 gap-4")}>
				{(Object.keys(CHOICES) as (keyof typeof CHOICES)[]).map((key) => (
					<TextField
						key={key}
						select
						size="small"
						label={t(`config.rollDisplay.${key}`)}
						disabled={advancedHeader && key === "commentPosition"}
						value={value[key] ?? CHOICES[key].values[0]}
						onChange={(e) => set(key, e.target.value as never)}
					>
						{CHOICES[key].values.map((choice) => (
							<MenuItem key={choice} value={choice}>
								{t(`config.rollDisplay.${CHOICES[key].key}.${choice}`)}
							</MenuItem>
						))}
					</TextField>
				))}
			</div>

			<Box>
				<FormControlLabel
					control={
						<Switch
							checked={advancedHeader}
							onChange={(e) => {
								setAdvancedHeader(e.target.checked);
								set(
									"headerTemplate",
									e.target.checked
										? headerFormat({ commentPosition: value.commentPosition ?? "line" })
										: ""
								);
							}}
						/>
					}
					label={t("config.rollDisplay.advancedHeader")}
				/>
				{advancedHeader && (
					<TextField
						fullWidth
						multiline
						minRows={2}
						size="small"
						label={t("config.rollDisplay.headerTemplate")}
						error={headerError}
						helperText={t(
							headerError
								? "config.rollDisplay.headerTemplateError"
								: "config.rollDisplay.headerTemplateHelper"
						)}
						value={value.headerTemplate ?? ""}
						slotProps={{
							htmlInput: { maxLength: 300 },
							input: { endAdornment: <TemplateVariablesHelp kind="header" /> },
						}}
						onChange={(e) => set("headerTemplate", e.target.value)}
					/>
				)}
			</Box>
		</>
	);
}
