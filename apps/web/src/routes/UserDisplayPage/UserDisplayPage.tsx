import { authApi } from "@dicelette/api";
import type { RollDisplay } from "@dicelette/types";
import { Alert, Container, Stack, Typography } from "@mui/material";
import { ConfigFormFooter, LoadingSpinner, useI18n } from "@shared";
import { type FormEvent, useEffect, useState } from "react";
import RollDisplayFields, {
	templateError,
} from "../../features/guild-config/ui/RollDisplayFields";
import RollDisplayPreview from "../../features/guild-config/ui/RollDisplayPreview";

/** Roll display of the player, used outside servers with the bot (account install, DMs). */
export default function UserDisplayPage() {
	const { t } = useI18n();
	const [saved, setSaved] = useState<RollDisplay>();
	const [value, setValue] = useState<RollDisplay>({});
	const [error, setError] = useState<string>();
	const [saving, setSaving] = useState(false);
	const [saveSuccess, setSaveSuccess] = useState(false);

	useEffect(() => {
		authApi
			.getDisplay()
			.then(({ data }) => {
				setSaved(data.rollDisplay);
				setValue(data.rollDisplay);
			})
			.catch(() => setError(t("userDisplay.loadError")));
	}, [t]);

	const invalid = value.advanced ? templateError(value.template) : undefined;

	const submit = async (event: FormEvent) => {
		event.preventDefault();
		if (invalid) return;
		setSaving(true);
		setSaveSuccess(false);
		try {
			const { data } = await authApi.updateDisplay({ rollDisplay: value });
			setSaved(data.rollDisplay);
			setValue(data.rollDisplay);
			setSaveSuccess(true);
		} catch {
			setError(t("common.unexpectedError"));
		} finally {
			setSaving(false);
		}
	};

	if (!saved && !error) return <LoadingSpinner />;

	return (
		<Container maxWidth="md" className="py-6">
			<form onSubmit={submit} onReset={() => setValue(saved ?? {})}>
				<Stack spacing={2}>
					<Typography variant="h5">{t("userDisplay.title")}</Typography>
					<Typography variant="body2" color="text.secondary">
						{t("userDisplay.description")}
					</Typography>
					{error && <Alert severity="error">{error}</Alert>}
					{invalid && <Alert severity="error">{t(invalid)}</Alert>}
					<RollDisplayFields value={value} onChange={setValue} />
					<RollDisplayPreview rollDisplay={value} />
				</Stack>
				<ConfigFormFooter
					isDirty={JSON.stringify(value) !== JSON.stringify(saved ?? {})}
					saving={saving}
					onReset={() => setValue(saved ?? {})}
					saveSuccess={saveSuccess}
				/>
			</form>
		</Container>
	);
}
