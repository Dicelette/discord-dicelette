import { type ApiAccountData, accountApi } from "@dicelette/api";
import DeleteForeverIcon from "@mui/icons-material/DeleteForever";
import DownloadIcon from "@mui/icons-material/Download";
import {
	Alert,
	Button,
	Dialog,
	DialogActions,
	DialogContent,
	DialogContentText,
	DialogTitle,
	Stack,
	Typography,
} from "@mui/material";
import { LoadingSpinner, useI18n } from "@shared";
import { useState } from "react";
import GuildDataList from "./GuildDataList";
import { LoadError, useSectionData } from "./load";

const fetchData = () => accountApi.getData().then(({ data }) => data);

/** Show, export or delete everything the bot stores for the user. */
export default function DataSection() {
	const { t } = useI18n();
	const [confirm, setConfirm] = useState(false);
	const [busy, setBusy] = useState(false);
	const [status, setStatus] = useState<{ severity: "success" | "error"; text: string }>();
	const [data, setData] = useState<ApiAccountData>();
	const { loaded, failed, retry } = useSectionData(fetchData, setData);

	const run = async (action: () => Promise<void>, success?: string) => {
		setBusy(true);
		setStatus(undefined);
		try {
			await action();
			if (success) setStatus({ severity: "success", text: success });
		} catch {
			setStatus({ severity: "error", text: t("common.unexpectedError") });
		} finally {
			setBusy(false);
		}
	};

	const exportData = () => {
		if (!data) return;
		const url = URL.createObjectURL(
			new Blob([JSON.stringify(data, null, 2)], { type: "application/json" })
		);
		const link = document.createElement("a");
		link.href = url;
		link.download = "dicelette-data.json";
		link.click();
		URL.revokeObjectURL(url);
	};

	const deleteData = () => {
		setConfirm(false);
		return run(async () => {
			await accountApi.deleteData();
			setData(await fetchData());
		}, t("account.data.deleted"));
	};

	return (
		<Stack spacing={2} sx={{ alignItems: "flex-start" }}>
			<Typography variant="body2" color="text.secondary">
				{t("account.data.description")}
			</Typography>
			{status && <Alert severity={status.severity}>{status.text}</Alert>}
			<Stack direction="row" spacing={2}>
				<Button
					variant="outlined"
					startIcon={<DownloadIcon />}
					onClick={exportData}
					disabled={busy || !loaded}
				>
					{t("account.data.export")}
				</Button>
				<Button
					variant="outlined"
					color="error"
					startIcon={<DeleteForeverIcon />}
					onClick={() => setConfirm(true)}
					disabled={busy}
				>
					{t("account.data.delete")}
				</Button>
			</Stack>
			{failed ? (
				<LoadError message={t("account.loadError")} onRetry={retry} />
			) : !loaded ? (
				<LoadingSpinner inline />
			) : (
				data && <GuildDataList guilds={data.guilds} />
			)}
			<Dialog open={confirm} onClose={() => setConfirm(false)}>
				<DialogTitle>{t("account.data.confirmTitle")}</DialogTitle>
				<DialogContent>
					<DialogContentText>{t("account.data.confirmText")}</DialogContentText>
				</DialogContent>
				<DialogActions>
					<Button onClick={() => setConfirm(false)}>{t("common.cancel")}</Button>
					<Button color="error" variant="contained" onClick={deleteData}>
						{t("account.data.delete")}
					</Button>
				</DialogActions>
			</Dialog>
		</Stack>
	);
}
