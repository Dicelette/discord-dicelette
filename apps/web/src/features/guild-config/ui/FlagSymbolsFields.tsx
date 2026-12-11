import { DISCORD_FLAG_DEFAULTS, type FlagSymbols } from "@dicelette/core";
import {
	ExpandLess,
	ExpandMore,
	RestartAlt,
	Visibility,
	VisibilityOff,
} from "@mui/icons-material";
import { Box, Button, Collapse, IconButton, TextField, Tooltip } from "@mui/material";
import { useI18n } from "@shared";
import { useState } from "react";

type Flag = keyof typeof DISCORD_FLAG_DEFAULTS;
const FLAGS = Object.keys(DISCORD_FLAG_DEFAULTS) as Flag[];

interface Props {
	value?: FlagSymbols;
	onChange: (value: FlagSymbols | undefined) => void;
	compact?: boolean;
	/** Always shown, without the toggle button. */
	expanded?: boolean;
}

/** Symbols shown after each die (critical, target, exploded…); `""` hides one. */
export default function FlagSymbolsFields({
	value = {},
	onChange,
	compact,
	expanded,
}: Props) {
	const { t } = useI18n();
	const changed = Object.keys(value).length;
	const [open, setOpen] = useState(changed > 0);

	const set = (flag: Flag, symbol?: string) => {
		const { [flag]: _, ...rest } = value;
		const next = symbol === undefined ? rest : { ...rest, [flag]: symbol };
		onChange(Object.keys(next).length ? next : undefined);
	};

	return (
		<Box>
			{!expanded && (
				<Button
					size="small"
					onClick={() => setOpen(!open)}
					endIcon={open ? <ExpandLess /> : <ExpandMore />}
				>
					{t("config.rollDisplay.flags.title")}
					{changed ? ` (${changed})` : ""}
				</Button>
			)}
			<Collapse in={expanded || open}>
				<div className={`grid grid-cols-2 ${compact ? "" : "md:grid-cols-4"} gap-2 pt-2`}>
					{FLAGS.map((flag) => {
						const hidden = value[flag] === "";
						return (
							<TextField
								key={flag}
								size="small"
								label={t(`config.rollDisplay.flags.names.${flag}`)}
								placeholder={
									hidden
										? t("config.rollDisplay.flags.hidden")
										: DISCORD_FLAG_DEFAULTS[flag] || t("config.rollDisplay.flags.none")
								}
								disabled={hidden}
								value={value[flag] ?? ""}
								slotProps={{
									inputLabel: { shrink: true },
									htmlInput: { maxLength: 8 },
									input: {
										endAdornment: (
											<Tooltip
												title={t(`config.rollDisplay.flags.${hidden ? "show" : "hide"}`)}
											>
												<IconButton
													size="small"
													edge="end"
													onClick={() => set(flag, hidden ? undefined : "")}
												>
													{hidden ? (
														<VisibilityOff fontSize="small" />
													) : (
														<Visibility fontSize="small" />
													)}
												</IconButton>
											</Tooltip>
										),
									},
								}}
								onChange={(e) => {
									const symbol = e.target.value.replaceAll("`", "");
									set(flag, symbol || undefined);
								}}
							/>
						);
					})}
				</div>
				<Button
					size="small"
					startIcon={<RestartAlt />}
					disabled={!changed}
					onClick={() => onChange(undefined)}
				>
					{t("config.rollDisplay.resetTemplate")}
				</Button>
			</Collapse>
		</Box>
	);
}
