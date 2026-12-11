import { defaultTemplate, templateIssues } from "@dicelette/parse_result";
import type { RollDisplay, VerdictLabel } from "@dicelette/types";
import { RestartAlt } from "@mui/icons-material";
import {
	Box,
	Button,
	FormControlLabel,
	MenuItem,
	Stack,
	Switch,
	TextField,
	ToggleButton,
	ToggleButtonGroup,
	Typography,
} from "@mui/material";
import { useI18n } from "@shared";
import type { ReactNode } from "react";
import FlagSymbolsFields from "./FlagSymbolsFields";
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
const warningSx = { "& .MuiFormHelperText-root": { color: "warning.main" } } as const;

/** Error key of a message template that can't be saved. */
export function templateError(template?: string) {
	const issues = templateIssues(template);
	if (issues.author) return "config.rollDisplay.templateNoAuthor";
	if (issues.roll) return "config.rollDisplay.templateNoRoll";
	return undefined;
}

export const groupTitleSx = { color: "text.secondary", fontWeight: 600, mt: 1 } as const;

interface Props {
	value?: RollDisplay;
	onChange: (value: RollDisplay) => void;
	/** One column, for narrow panels. */
	compact?: boolean;
	/** Verdict words are useless when the success/failure comparison is disabled. */
	hideLabels?: boolean;
	/** Switch for the success/failure comparison, shown in the verdict group. */
	compareToggle?: ReactNode;
	/** Switch for the logs timestamp. */
	timestampToggle?: ReactNode;
	/** Sort order of the dice results. */
	sortField?: ReactNode;
	/** Leaves the dice symbols out, when shown elsewhere. */
	hideFlagSymbols?: boolean;
}

/** Roll display settings shared by the dashboard and the playground, grouped by message area. */
export default function RollDisplayFields({
	value = {},
	onChange,
	compact,
	hideLabels,
	compareToggle,
	timestampToggle,
	sortField,
	hideFlagSymbols,
}: Props) {
	const { t } = useI18n();
	const advanced = !!value.advanced;
	const set = <K extends keyof RollDisplay>(key: K, v: RollDisplay[K]) =>
		onChange({ ...value, [key]: v });
	const grid = (cols: string) => `grid grid-cols-1 ${compact ? "" : cols} gap-2`;
	const error = advanced ? templateError(value.template) : undefined;
	const noVerdict = !error && templateIssues(value.template).verdict;

	const toggle = (key: (typeof TOGGLES)[number] | "hideReplyMention") => (
		<FormControlLabel
			key={key}
			control={
				<Switch checked={!!value[key]} onChange={(e) => set(key, e.target.checked)} />
			}
			label={t(`config.rollDisplay.${key}`)}
		/>
	);
	const group = (title: string, children: ReactNode) => (
		<Stack spacing={1}>
			<Typography variant="subtitle2" sx={groupTitleSx}>
				{title}
			</Typography>
			{children}
		</Stack>
	);

	return (
		<>
			<ToggleButtonGroup
				exclusive
				size="small"
				color="primary"
				value={advanced ? "advanced" : "simple"}
				onChange={(_, mode) => {
					if (!mode) return;
					onChange({
						...value,
						advanced: mode === "advanced",
						template: value.template?.trim() ? value.template : defaultTemplate(value),
					});
				}}
			>
				<ToggleButton value="simple">{t("config.rollDisplay.modeSimple")}</ToggleButton>
				<ToggleButton value="advanced">
					{t("config.rollDisplay.modeAdvanced")}
				</ToggleButton>
			</ToggleButtonGroup>

			{advanced ? (
				<Box>
					<TextField
						fullWidth
						multiline
						minRows={4}
						size="small"
						label={t("config.rollDisplay.template")}
						error={!!error}
						sx={noVerdict ? warningSx : undefined}
						helperText={t(
							error ??
								(noVerdict
									? "config.rollDisplay.templateNoVerdict"
									: "config.rollDisplay.templateHelper")
						)}
						value={value.template ?? ""}
						slotProps={{
							htmlInput: { maxLength: 600 },
							input: { endAdornment: <TemplateVariablesHelp /> },
						}}
						onChange={(e) => set("template", e.target.value)}
					/>
					<Button
						size="small"
						startIcon={<RestartAlt />}
						onClick={() => set("template", defaultTemplate(value))}
					>
						{t("config.rollDisplay.resetTemplate")}
					</Button>
					<Box>{toggle("hideReplyMention")}</Box>
				</Box>
			) : (
				<>
					{group(
						t("config.rollDisplay.header"),
						<>
							<div className={grid("md:grid-cols-2 gap-4")}>
								{(Object.keys(CHOICES) as (keyof typeof CHOICES)[]).map((key) => (
									<TextField
										key={key}
										select
										size="small"
										label={t(`config.rollDisplay.${key}`)}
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
							<div className={grid("md:grid-cols-2")}>
								{toggle("hideHeaderCompare")}
								{toggle("hideReplyMention")}
							</div>
						</>
					)}
					{group(
						t("config.rollDisplay.groups.line"),
						<div className={grid("md:grid-cols-2")}>
							{toggle("hideNotation")}
							{toggle("hideDetails")}
						</div>
					)}
				</>
			)}

			{group(
				t("config.rollDisplay.groups.verdict"),
				<>
					<Box>{compareToggle}</Box>
					{!hideLabels && (
						<div className="grid grid-cols-2 gap-2">
							{(Object.keys(LABELS) as VerdictLabel[]).map((key) => (
								<TextField
									key={key}
									size="small"
									label={t(`config.rollDisplay.labels.${key}`)}
									placeholder={t(LABELS[key])}
									value={value.labels?.[key] ?? ""}
									slotProps={{ htmlInput: { maxLength: 64 } }}
									onChange={(e) =>
										set("labels", { ...value.labels, [key]: e.target.value })
									}
								/>
							))}
						</div>
					)}
				</>
			)}

			{(sortField || !hideFlagSymbols) &&
				group(
					t("config.rollDisplay.groups.dice"),
					<>
						{sortField && <Box>{sortField}</Box>}
						{!hideFlagSymbols && (
							<FlagSymbolsFields
								value={value.flagSymbols}
								onChange={(flagSymbols) => set("flagSymbols", flagSymbols)}
								compact={compact}
							/>
						)}
					</>
				)}

			{timestampToggle &&
				group(t("config.rollDisplay.groups.logs"), <Box>{timestampToggle}</Box>)}
		</>
	);
}
