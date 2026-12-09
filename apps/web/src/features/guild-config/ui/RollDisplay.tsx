import { isRolling, ResultAsText } from "@dicelette/parse_result";
import type { ApiGuildData } from "@dicelette/types";
import { Casino } from "@mui/icons-material";
import {
	Box,
	Button,
	FormControlLabel,
	Paper,
	Stack,
	Switch,
	Typography,
	useMediaQuery,
	useTheme,
} from "@mui/material";
import { DiscordMarkdown, SectionTitle, toDiscordLocale, useI18n } from "@shared";
import { memo, useMemo, useState } from "react";
import { type Control, Controller, useWatch } from "react-hook-form";
import RollDisplayFields, { templateError } from "./RollDisplayFields";

const PREVIEW_DICE = ["1d20+3>=10", "2d6+1"];
const PREVIEW_USER = "0".repeat(18);
const headerSx = { alignItems: "center", justifyContent: "space-between" } as const;
const previewSx = { p: 2, bgcolor: "var(--bg-default)" } as const;
const layoutSx = {
	display: "grid",
	gap: 3,
	alignItems: "start",
	gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "minmax(0, 1fr) 380px" },
} as const;
const previewColumnSx = { position: { lg: "sticky" }, top: { lg: 16 } } as const;

interface Props {
	control: Control<ApiGuildData>;
}

function RollDisplay({ control }: Props) {
	const { t, locale } = useI18n();
	const rollDisplay = useWatch({ control, name: "rollDisplay" });
	const disableCompare = useWatch({ control, name: "disableCompare" });
	const timestamp = useWatch({ control, name: "timestamp" });
	const [seed, setSeed] = useState(0);
	const sideBySide = useMediaQuery(useTheme().breakpoints.up("lg"));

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
						{ lang: toDiscordLocale(locale), config: { rollDisplay, timestamp } },
						{ failure: 1, success: 20 },
						i === 0 ? t("config.rollDisplay.previewCharacter") : undefined
					).onMessageSend(undefined, PREVIEW_USER)
				)
				.join("\n\n"),
		[rolls, rollDisplay, timestamp, locale, t]
	);

	return (
		<>
			<SectionTitle>{t("config.sections.rollDisplay")}</SectionTitle>
			<Box sx={layoutSx}>
				<Stack spacing={2}>
					<Controller
						name="rollDisplay"
						control={control}
						rules={{
							validate: (value) => {
								const error = value?.advanced && templateError(value.template);
								return !error || t(error);
							},
						}}
						render={({ field }) => (
							<RollDisplayFields
								value={field.value}
								onChange={field.onChange}
								hideLabels={!!disableCompare}
								toggles={
									<>
										<Controller
											name="timestamp"
											control={control}
											render={({ field }) => (
												<FormControlLabel
													control={
														<Switch
															checked={!!field.value}
															onChange={(e) => field.onChange(e.target.checked)}
														/>
													}
													label={t("config.fields.timestamp")}
												/>
											)}
										/>
										<Controller
											name="disableCompare"
											control={control}
											render={({ field }) => (
												<FormControlLabel
													control={
														<Switch
															checked={!!field.value}
															onChange={(e) => field.onChange(e.target.checked)}
														/>
													}
													label={t("config.fields.disableCompare")}
												/>
											)}
										/>
									</>
								}
								compact={sideBySide}
							/>
						)}
					/>
				</Stack>
				<Box sx={previewColumnSx}>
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
			</Box>
		</>
	);
}

export default memo(RollDisplay);
