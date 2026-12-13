import type { SortOrder } from "@dicelette/core";
import { isRolling, ResultAsText } from "@dicelette/parse_result";
import type { RollDisplay } from "@dicelette/types";
import { Casino } from "@mui/icons-material";
import {
	Box,
	Button,
	Paper,
	Stack,
	type SxProps,
	type Theme,
	Typography,
} from "@mui/material";
import { DiscordMarkdown, toDiscordLocale, useI18n } from "@shared";
import { useMemo, useState } from "react";

const PREVIEW_DICE = ["1d20+3>=10", "3d6+1"];
const PREVIEW_USER = "0".repeat(18);
const headerSx = { alignItems: "center", justifyContent: "space-between" } as const;
const previewSx = { p: 2, bgcolor: "var(--bg-default)" } as const;

interface Props {
	rollDisplay?: RollDisplay;
	timestamp?: boolean;
	disableCompare?: boolean;
	sortOrder?: SortOrder;
	sx?: SxProps<Theme>;
}

/** Live preview of roll messages with the given display settings. */
export default function RollDisplayPreview({
	rollDisplay,
	timestamp,
	disableCompare,
	sortOrder,
	sx,
}: Props) {
	const { t, locale } = useI18n();
	const [seed, setSeed] = useState(0);

	// biome-ignore lint/correctness/useExhaustiveDependencies: `seed` re-rolls the preview
	const rolls = useMemo(
		() =>
			PREVIEW_DICE.map(
				(dice) =>
					isRolling(dice, undefined, undefined, false, !!disableCompare, sortOrder)
						?.result
			),
		[seed, disableCompare, sortOrder]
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
		<Box sx={sx}>
			<Stack direction="row" sx={headerSx}>
				<Typography variant="subtitle2">{t("config.rollDisplay.preview")}</Typography>
				<Button size="small" startIcon={<Casino />} onClick={() => setSeed((s) => s + 1)}>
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
	);
}
