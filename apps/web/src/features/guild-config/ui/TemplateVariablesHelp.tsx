import { HelpOutlined } from "@mui/icons-material";
import {
	Button,
	Dialog,
	DialogActions,
	DialogContent,
	DialogTitle,
	IconButton,
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableRow,
	Tooltip,
	Typography,
} from "@mui/material";
import { DiscordMarkdown, useI18n } from "@shared";
import { useState } from "react";

const VARIABLES = {
	line: ["verdict", "notation", "details", "total"],
	header: ["name", "character", "player", "compare", "time", "stat", "comment"],
} as const;

export default function TemplateVariablesHelp({
	kind,
}: {
	kind: keyof typeof VARIABLES;
}) {
	const { t } = useI18n();
	const [open, setOpen] = useState(false);
	const base = `config.rollDisplay.help.${kind}`;
	return (
		<>
			<Tooltip title={t("config.rollDisplay.help.button")}>
				<IconButton
					size="small"
					aria-label={t("config.rollDisplay.help.button")}
					onClick={() => setOpen(true)}
				>
					<HelpOutlined fontSize="small" />
				</IconButton>
			</Tooltip>
			<Dialog open={open} onClose={() => setOpen(false)} maxWidth="md" fullWidth>
				<DialogTitle>{t(`${base}.title`)}</DialogTitle>
				<DialogContent>
					<Table size="small">
						<TableHead>
							<TableRow>
								<TableCell>{t("config.rollDisplay.help.variable")}</TableCell>
								<TableCell>{t("config.rollDisplay.help.description")}</TableCell>
								<TableCell>{t("config.rollDisplay.help.example")}</TableCell>
							</TableRow>
						</TableHead>
						<TableBody>
							{VARIABLES[kind].map((key) => (
								<TableRow key={key}>
									<TableCell>
										<code>{`{{${key}}}`}</code>
									</TableCell>
									<TableCell>{t(`${base}.${key}.description`)}</TableCell>
									<TableCell>
										<DiscordMarkdown content={t(`${base}.${key}.example`)} />
									</TableCell>
								</TableRow>
							))}
						</TableBody>
					</Table>
					<Typography variant="body2" sx={{ mt: 2 }}>
						{t(`${base}.rules`)}
					</Typography>
				</DialogContent>
				<DialogActions>
					<Button onClick={() => setOpen(false)}>
						{t("config.rollDisplay.help.close")}
					</Button>
				</DialogActions>
			</Dialog>
		</>
	);
}
