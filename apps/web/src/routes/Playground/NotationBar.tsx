import { Casino, MenuBook } from "@mui/icons-material";
import {
	Box,
	Button,
	ListItemText,
	Menu,
	MenuItem,
	Paper,
	TextField,
	Tooltip,
} from "@mui/material";
import { useI18n } from "@shared";
import { useState } from "react";
import { EXAMPLES, QUICK_DICE } from "./constants";
import { monoSx, paperSx } from "./styles";

interface Props {
	expression: string;
	onChange: (expression: string) => void;
	onRoll: (expression?: string) => void;
}

export default function NotationBar({ expression, onChange, onRoll }: Props) {
	const { t } = useI18n();
	const [examplesAnchor, setExamplesAnchor] = useState<HTMLElement | null>(null);

	const rollWith = (value: string) => {
		onChange(value);
		onRoll(value);
	};

	return (
		<Paper variant="outlined" sx={paperSx}>
			<Box
				sx={{
					display: "flex",
					flexDirection: { xs: "column", sm: "row" },
					gap: 1.5,
					alignItems: { sm: "flex-start" },
				}}
			>
				<TextField
					label={t("playground.expression.label")}
					placeholder={t("playground.expression.placeholder")}
					value={expression}
					onChange={(e) => onChange(e.target.value)}
					onKeyDown={(e) => {
						if (e.key === "Enter") onRoll();
					}}
					helperText={t("playground.expression.helper")}
					fullWidth
					autoFocus
					slotProps={{ htmlInput: { sx: monoSx, spellCheck: false } }}
				/>
				<Button
					variant="contained"
					size="large"
					startIcon={<Casino />}
					onClick={() => onRoll()}
					sx={{ textTransform: "none", height: 56, px: 3, flexShrink: 0 }}
				>
					{t("playground.roll")}
				</Button>
			</Box>
			<Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, mt: 1.5 }}>
				{QUICK_DICE.map((faces) => {
					const dice = `1d${faces}`;
					return (
						<Tooltip key={faces} title={t("playground.quickDice", { dice })}>
							<Button
								variant="outlined"
								size="small"
								color="inherit"
								onClick={() => rollWith(dice)}
								sx={{
									...monoSx,
									minWidth: 0,
									px: 1.5,
									textTransform: "none",
									borderColor: "divider",
								}}
							>
								d{faces}
							</Button>
						</Tooltip>
					);
				})}
				<Button
					variant="outlined"
					size="small"
					color="inherit"
					startIcon={<MenuBook fontSize="small" />}
					onClick={(e) => setExamplesAnchor(e.currentTarget)}
					sx={{ textTransform: "none", ml: { sm: "auto" }, borderColor: "divider" }}
				>
					{t("playground.examples.button")}
				</Button>
				<Menu
					anchorEl={examplesAnchor}
					open={!!examplesAnchor}
					onClose={() => setExamplesAnchor(null)}
				>
					{EXAMPLES.map((example) => (
						<MenuItem
							key={example.key}
							onClick={() => {
								setExamplesAnchor(null);
								rollWith(example.expression);
							}}
						>
							<ListItemText
								primary={t(`playground.examples.${example.key}`)}
								secondary={example.expression}
								slotProps={{ secondary: { sx: monoSx } }}
							/>
						</MenuItem>
					))}
				</Menu>
			</Box>
		</Paper>
	);
}
