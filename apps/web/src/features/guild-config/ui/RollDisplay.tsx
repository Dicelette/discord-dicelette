import { ROLL_FORMAT } from "@dicelette/core";
import { headerFormat, isRolling, ResultAsText } from "@dicelette/parse_result";
import type { ApiGuildData, VerdictLabel } from "@dicelette/types";
import { Casino } from "@mui/icons-material";
import {
	Box,
	Button,
	FormControlLabel,
	MenuItem,
	Paper,
	Stack,
	Switch,
	TextField,
	Typography,
} from "@mui/material";
import { DiscordMarkdown, SectionTitle, toDiscordLocale, useI18n } from "@shared";
import { memo, useMemo, useState } from "react";
import { type Control, Controller, useWatch } from "react-hook-form";
import TemplateVariablesHelp from "./TemplateVariablesHelp";

const PREVIEW_DICE = ["1d20+3>=10", "2d6+1"];
const PREVIEW_USER = "0".repeat(18);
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
const AUTHOR_PLACEHOLDER = /\{\{\s*(?:name|player|character)\s*\}\}/;
const missingAuthor = (template?: string) =>
	!!template?.trim() && !AUTHOR_PLACEHOLDER.test(template);
const headerSx = { alignItems: "center", justifyContent: "space-between" } as const;
const previewSx = { p: 2, bgcolor: "action.hover" } as const;

interface Props {
	control: Control<ApiGuildData>;
}

function RollDisplay({ control }: Props) {
	const { t, locale } = useI18n();
	const rollDisplay = useWatch({ control, name: "rollDisplay" });
	const disableCompare = useWatch({ control, name: "disableCompare" });
	const [seed, setSeed] = useState(0);
	const [advanced, setAdvanced] = useState(!!rollDisplay?.template);
	const [advancedHeader, setAdvancedHeader] = useState(!!rollDisplay?.headerTemplate);

	// biome-ignore lint/correctness/useExhaustiveDependencies: `seed` re-rolls the preview
	const rolls = useMemo(
		() =>
			PREVIEW_DICE.map(
				(dice) => isRolling(dice, undefined, undefined, false, !!disableCompare)?.result
			),
		[seed, disableCompare]
	);
	const preview = useMemo(
		() =>
			rolls
				.map((result, i) =>
					new ResultAsText(
						result && i === 0
							? { ...result, comment: t("config.rollDisplay.previewComment") }
							: result,
						{ lang: toDiscordLocale(locale), config: { rollDisplay } },
						{ failure: 1, success: 20 },
						i === 0 ? t("config.rollDisplay.previewCharacter") : undefined
					).onMessageSend(undefined, PREVIEW_USER)
				)
				.join("\n\n"),
		[rolls, rollDisplay, locale, t]
	);

	return (
		<>
			<SectionTitle>{t("config.sections.rollDisplay")}</SectionTitle>
			<Stack spacing={2}>
				<Box>
					<Controller
						name="disableCompare"
						control={control}
						render={({ field }) => (
							<FormControlLabel
								control={
									<Switch
										checked={!!field.value}
										onChange={(e) => field.onChange(e.target.checked || false)}
									/>
								}
								label={t("config.fields.disableCompare")}
							/>
						)}
					/>
				</Box>
				<div className="grid grid-cols-1 md:grid-cols-3 gap-2">
					{TOGGLES.map((key) => (
						<Controller
							key={key}
							name={`rollDisplay.${key}`}
							control={control}
							render={({ field }) => (
								<FormControlLabel
									control={
										<Switch
											checked={!!field.value}
											disabled={advanced && key !== "hideHeaderCompare"}
											onChange={(e) => field.onChange(e.target.checked)}
										/>
									}
									label={t(`config.rollDisplay.${key}`)}
								/>
							)}
						/>
					))}
				</div>

				<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
					{(Object.keys(LABELS) as VerdictLabel[]).map((key) => (
						<Controller
							key={key}
							name={`rollDisplay.labels.${key}`}
							control={control}
							render={({ field }) => (
								<TextField
									size="small"
									label={t(`config.rollDisplay.labels.${key}`)}
									placeholder={t(LABELS[key])}
									value={field.value ?? ""}
									slotProps={{ htmlInput: { maxLength: 64 } }}
									onChange={(e) => field.onChange(e.target.value)}
								/>
							)}
						/>
					))}
				</div>

				<Controller
					name="rollDisplay.template"
					control={control}
					render={({ field }) => (
						<Box>
							<FormControlLabel
								control={
									<Switch
										checked={advanced}
										onChange={(e) => {
											setAdvanced(e.target.checked);
											field.onChange(e.target.checked ? ROLL_FORMAT : "");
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
									helperText={t("config.rollDisplay.templateHelper")}
									value={field.value ?? ""}
									slotProps={{
										htmlInput: { maxLength: 300 },
										input: { endAdornment: <TemplateVariablesHelp kind="line" /> },
									}}
									onChange={(e) => field.onChange(e.target.value)}
								/>
							)}
						</Box>
					)}
				/>

				<Typography variant="subtitle2">{t("config.rollDisplay.header")}</Typography>
				<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
					{(Object.keys(CHOICES) as (keyof typeof CHOICES)[]).map((key) => (
						<Controller
							key={key}
							name={`rollDisplay.${key}`}
							control={control}
							render={({ field }) => (
								<TextField
									select
									size="small"
									label={t(`config.rollDisplay.${key}`)}
									disabled={advancedHeader && key === "commentPosition"}
									value={field.value ?? CHOICES[key].values[0]}
									onChange={(e) => field.onChange(e.target.value)}
								>
									{CHOICES[key].values.map((value) => (
										<MenuItem key={value} value={value}>
											{t(`config.rollDisplay.${CHOICES[key].key}.${value}`)}
										</MenuItem>
									))}
								</TextField>
							)}
						/>
					))}
				</div>

				<Controller
					name="rollDisplay.headerTemplate"
					control={control}
					rules={{
						validate: (value) =>
							!missingAuthor(value) || t("config.rollDisplay.headerTemplateError"),
					}}
					render={({ field }) => (
						<Box>
							<FormControlLabel
								control={
									<Switch
										checked={advancedHeader}
										onChange={(e) => {
											setAdvancedHeader(e.target.checked);
											field.onChange(
												e.target.checked
													? headerFormat({
															commentPosition: rollDisplay?.commentPosition ?? "line",
														})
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
									error={missingAuthor(field.value)}
									helperText={t(
										missingAuthor(field.value)
											? "config.rollDisplay.headerTemplateError"
											: "config.rollDisplay.headerTemplateHelper"
									)}
									value={field.value ?? ""}
									slotProps={{
										htmlInput: { maxLength: 300 },
										input: { endAdornment: <TemplateVariablesHelp kind="header" /> },
									}}
									onChange={(e) => field.onChange(e.target.value)}
								/>
							)}
						</Box>
					)}
				/>

				<Box>
					<Stack direction="row" sx={headerSx}>
						<Typography variant="subtitle2">{t("config.rollDisplay.preview")}</Typography>
						<Button
							size="small"
							startIcon={<Casino />}
							onClick={() => setSeed((s) => s + 1)}
						>
							{t("config.rollDisplay.reroll")}
						</Button>
					</Stack>
					<Paper variant="outlined" sx={previewSx}>
						<DiscordMarkdown
							content={preview}
							mentions={{ [PREVIEW_USER]: t("playground.options.pseudoDefault") }}
						/>
					</Paper>
				</Box>
			</Stack>
		</>
	);
}

export default memo(RollDisplay);
