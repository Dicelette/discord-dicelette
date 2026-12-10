import { type ApiUserDisplay, authApi } from "@dicelette/api";
import { Alert, Stack, Typography } from "@mui/material";
import { ConfigFormFooter, LoadingSpinner, SortOrderSelect, useI18n } from "@shared";
import { type FormEvent, useCallback, useEffect, useState } from "react";
import RollDisplayFields, {
	templateError,
} from "../../features/guild-config/ui/RollDisplayFields";
import RollDisplayPreview from "../../features/guild-config/ui/RollDisplayPreview";

const EMPTY: ApiUserDisplay = { rollDisplay: {} };

/** Roll display of the player, used outside servers with the bot (account install, DMs). */
export default function DisplaySection() {
	const { t } = useI18n();
	const [saved, setSaved] = useState<ApiUserDisplay>();
	const [value, setValue] = useState<ApiUserDisplay>(EMPTY);
	const [error, setError] = useState<string>();
	const [saving, setSaving] = useState(false);
	const [saveSuccess, setSaveSuccess] = useState(false);

	const load = useCallback((data: ApiUserDisplay) => {
		setSaved(data);
		setValue(data);
	}, []);

	useEffect(() => {
		authApi
			.getDisplay()
			.then(({ data }) => load(data))
			.catch(() => setError(t("userDisplay.loadError")));
	}, [t, load]);

	const { rollDisplay, sortOrder } = value;
	const invalid = rollDisplay.advanced ? templateError(rollDisplay.template) : undefined;

	const submit = async (event: FormEvent) => {
		event.preventDefault();
		if (invalid) return;
		setSaving(true);
		setSaveSuccess(false);
		try {
			const { data } = await authApi.updateDisplay(value);
			load(data);
			setSaveSuccess(true);
		} catch {
			setError(t("common.unexpectedError"));
		} finally {
			setSaving(false);
		}
	};

	if (!saved && !error) return <LoadingSpinner />;
	const reset = () => setValue(saved ?? EMPTY);

	return (
		<form onSubmit={submit} onReset={reset}>
			<Stack spacing={2}>
				<Typography variant="body2" color="text.secondary">
					{t("userDisplay.description")}
				</Typography>
				{error && <Alert severity="error">{error}</Alert>}
				{invalid && <Alert severity="error">{t(invalid)}</Alert>}
				<RollDisplayFields
					value={rollDisplay}
					onChange={(next) => setValue((prev) => ({ ...prev, rollDisplay: next }))}
					sortField={
						<SortOrderSelect
							value={sortOrder}
							onChange={(next) => setValue((prev) => ({ ...prev, sortOrder: next }))}
						/>
					}
				/>
				<RollDisplayPreview rollDisplay={rollDisplay} sortOrder={sortOrder} />
			</Stack>
			<ConfigFormFooter
				isDirty={JSON.stringify(value) !== JSON.stringify(saved ?? EMPTY)}
				saving={saving}
				onReset={reset}
				saveSuccess={saveSuccess}
			/>
		</form>
	);
}
