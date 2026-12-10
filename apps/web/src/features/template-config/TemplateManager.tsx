import { Add, Delete, Description, Edit } from "@mui/icons-material";
import {
	Alert,
	Box,
	Button,
	CircularProgress,
	Dialog,
	DialogActions,
	DialogContent,
	DialogTitle,
	Typography,
} from "@mui/material";
import { getChannelPathById, type Props, SectionTitle, useI18n } from "@shared";
import { exportJson } from "../user-config/utils.ts";
import { useTemplateManager } from "./hooks";
import { EditTemplateModal, TemplateView } from "./sections";

const alertMbSx = { mb: 2 } as const;
const actionsBoxSx = { display: "flex", gap: 1, mb: 2, flexWrap: "wrap" } as const;
const emptySx = {
	display: "flex",
	flexDirection: "column",
	alignItems: "center",
	textAlign: "center",
	gap: 1.5,
	py: 5,
	px: 2,
	border: 1,
	borderStyle: "dashed",
	borderColor: "divider",
	borderRadius: 2,
} as const;

export default function TemplateManager({
	guildId,
	channels,
	defaultPublicChannelId,
	defaultPrivateChannelId,
	defaultTemplateChannelId,
	onTemplateChange,
	onCharactersDeleted,
}: Props & {
	defaultPublicChannelId?: string;
	defaultPrivateChannelId?: string;
	defaultTemplateChannelId?: string;
	onTemplateChange?: () => void;
	onCharactersDeleted?: () => void;
}) {
	const { t } = useI18n();
	const {
		template,
		loading,
		error,
		success,
		saving,
		confirmDelete,
		editModalOpen,
		hasCharacters,
		templateChannelId,
		publicChannelId,
		privateChannelId,
		dispatch,
		handleModalImport,
		handleExportCharacters,
		handleDelete,
	} = useTemplateManager(
		guildId,
		defaultTemplateChannelId,
		defaultPublicChannelId,
		defaultPrivateChannelId,
		onTemplateChange,
		onCharactersDeleted
	);

	const handleExportTemplate = () => {
		if (template) exportJson(template, "template.json");
	};

	return (
		<>
			<SectionTitle>{t("common.template").toTitle()}</SectionTitle>
			{error && (
				<Alert
					severity="error"
					sx={alertMbSx}
					onClose={() => dispatch({ type: "set_error", value: null })}
				>
					{error}
				</Alert>
			)}
			{success && (
				<Alert
					severity="success"
					sx={alertMbSx}
					onClose={() => dispatch({ type: "set_success", value: null })}
				>
					{success}
				</Alert>
			)}
			{loading ? (
				<CircularProgress size={24} />
			) : !template ? (
				<Box sx={emptySx}>
					<Description sx={{ fontSize: 40, color: "text.disabled" }} />
					<Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
						{t("template.empty.title")}
					</Typography>
					<Typography variant="body2" sx={{ color: "text.secondary", maxWidth: 480 }}>
						{t("template.empty.body")}
					</Typography>
					<Button
						variant="contained"
						startIcon={<Add />}
						onClick={() => dispatch({ type: "edit_modal", value: true })}
						disabled={saving}
					>
						{t("template.createModalTitle")}
					</Button>
				</Box>
			) : (
				<>
					<Box sx={actionsBoxSx}>
						<Button
							variant="outlined"
							startIcon={<Edit />}
							onClick={() => dispatch({ type: "edit_modal", value: true })}
							disabled={saving}
							size="small"
						>
							{t("common.edit").toTitle()}
						</Button>
						<Button
							variant="outlined"
							color="error"
							startIcon={<Delete />}
							onClick={() => dispatch({ type: "confirm_delete", value: true })}
							disabled={saving}
							size="small"
						>
							{t("template.delete")}
						</Button>
					</Box>
					<TemplateView
						template={template}
						defaultTemplateChannel={getChannelPathById(templateChannelId, channels)}
						defaultPrivateChannel={getChannelPathById(privateChannelId, channels)}
						defaultPublicChannel={getChannelPathById(publicChannelId, channels)}
					/>
				</>
			)}
			{/* Edit / create template via form modal */}
			<EditTemplateModal
				open={editModalOpen}
				onClose={() => dispatch({ type: "edit_modal", value: false })}
				onSave={handleModalImport}
				onExportTemplate={handleExportTemplate}
				channels={channels}
				hasCharacters={hasCharacters}
				existingTemplate={template ?? undefined}
				defaultTemplateChannelId={templateChannelId}
				defaultPublicChannelId={publicChannelId}
				defaultPrivateChannelId={privateChannelId}
			/>
			<Dialog
				open={confirmDelete}
				onClose={() => dispatch({ type: "confirm_delete", value: false })}
			>
				<DialogTitle>{t("template.deleteConfirmTitle")}</DialogTitle>
				<DialogContent>
					<Typography>{t("template.deleteConfirmBody")}</Typography>
				</DialogContent>
				<DialogActions>
					<Button onClick={() => dispatch({ type: "confirm_delete", value: false })}>
						{t("common.cancel")}
					</Button>
					<Button color="error" variant="contained" onClick={handleDelete}>
						{t("template.delete")}
					</Button>
				</DialogActions>
			</Dialog>
		</>
	);
}
