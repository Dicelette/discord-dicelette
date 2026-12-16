import { type ApiAccountSettings, accountApi } from "@dicelette/api";
import { Stack, Typography } from "@mui/material";
import { LoadingSpinner, useI18n } from "@shared";
import { useState } from "react";
import { UserConfigForm } from "../../features/user-config";
import { LoadError, type SectionProps, useSectionData } from "./load";

type Settings = ApiAccountSettings["settings"];
const fetchSettings = () => accountApi.get().then(({ data }) => data.settings);

/** Account defaults for the player options; sort order, snippets and attributes apply outside servers. */
export default function PlayerSection({ onDirtyChange }: SectionProps) {
	const { t } = useI18n();
	const [settings, setSettings] = useState<Settings>();
	const { loaded, failed, retry } = useSectionData(fetchSettings, setSettings);

	if (failed) return <LoadError message={t("account.loadError")} onRetry={retry} />;
	if (!loaded) return <LoadingSpinner inline />;
	return (
		<Stack spacing={2}>
			<Typography variant="body2" color="text.secondary">
				{t("account.player.description")}
			</Typography>
			<UserConfigForm initialConfig={settings ?? null} onDirtyChange={onDirtyChange} />
		</Stack>
	);
}
