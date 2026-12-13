import { type ApiAccountSettings, accountApi } from "@dicelette/api";
import { Alert, Stack, Typography } from "@mui/material";
import { LoadingSpinner, useI18n } from "@shared";
import { useEffect, useState } from "react";
import { UserConfigForm } from "../../features/user-config";

/** Account defaults for the player options; sort order, snippets and attributes apply outside servers. */
export default function PlayerSection() {
	const { t } = useI18n();
	const [settings, setSettings] = useState<ApiAccountSettings["settings"]>();
	const [error, setError] = useState<string>();

	useEffect(() => {
		accountApi
			.get()
			.then(({ data }) => setSettings(data.settings))
			.catch(() => setError(t("account.loadError")));
	}, [t]);

	if (error) return <Alert severity="error">{error}</Alert>;
	if (!settings) return <LoadingSpinner />;
	return (
		<Stack spacing={2}>
			<Typography variant="body2" color="text.secondary">
				{t("account.player.description")}
			</Typography>
			<UserConfigForm initialConfig={settings} />
		</Stack>
	);
}
