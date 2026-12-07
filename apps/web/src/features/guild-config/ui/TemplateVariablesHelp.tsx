import { HELP_GROUPS } from "@dicelette/parse_result";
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
import { Fragment, useState } from "react";

const groupSx = { fontWeight: 600, bgcolor: "action.hover" } as const;

export default function TemplateVariablesHelp() {
	const { t } = useI18n();
	const [open, setOpen] = useState(false);
	const base = "config.rollDisplay.help";
	return (
		<>
			<Tooltip title={t(`${base}.button`)}>
				<IconButton
					size="small"
					aria-label={t(`${base}.button`)}
					onClick={() => setOpen(true)}
				>
					<HelpOutlined fontSize="small" />
				</IconButton>
			</Tooltip>
			<Dialog open={open} onClose={() => setOpen(false)} maxWidth="md" fullWidth>
				<DialogTitle>{t(`${base}.title`)}</DialogTitle>
				<DialogContent>
					<Typography variant="body2" sx={{ mb: 2 }}>
						<DiscordMarkdown content={t(`${base}.intro`)} />
					</Typography>
					<Table size="small">
						<TableHead>
							<TableRow>
								<TableCell>{t(`${base}.variable`)}</TableCell>
								<TableCell>{t(`${base}.description`)}</TableCell>
								<TableCell>{t(`${base}.example`)}</TableCell>
							</TableRow>
						</TableHead>
						<TableBody>
							{HELP_GROUPS.map(({ group, keys }) => (
								<Fragment key={group}>
									<TableRow>
										<TableCell colSpan={3} sx={groupSx}>
											{t(`${base}.${group}`)}
										</TableCell>
									</TableRow>
									{keys.map((key) => (
										<TableRow key={key}>
											<TableCell>
												<code>{`{{${key}}}`}</code>
											</TableCell>
											<TableCell>{t(`${base}.keys.${key}.description`)}</TableCell>
											<TableCell>
												<DiscordMarkdown content={t(`${base}.keys.${key}.example`)} />
											</TableCell>
										</TableRow>
									))}
								</Fragment>
							))}
						</TableBody>
					</Table>
					<Typography variant="body2" sx={{ mt: 2 }}>
						{t(`${base}.rules`)}
					</Typography>
				</DialogContent>
				<DialogActions>
					<Button onClick={() => setOpen(false)}>{t(`${base}.close`)}</Button>
				</DialogActions>
			</Dialog>
		</>
	);
}
