import { type ApiUserDisplay, authApi } from "@dicelette/api";
import { Alert, Stack, Typography } from "@mui/material";
import {
	ConfigFormFooter,
	LoadingSpinner,
	SortOrderSelect,
	SortPoolSelect,
	useDirtyReport,
	useI18n,
} from "@shared";
import { type FormEvent, useCallback, useState } from "react";
import RollDisplayFields, {
	templateError,
} from "../../features/guild-config/ui/RollDisplayFields";
import RollDisplayPreview from "../../features/guild-config/ui/RollDisplayPreview";
import { LoadError, type SectionProps, useSectionData } from "./load";

const EMPTY: ApiUserDisplay = { rollDisplay: {} };
const fetchDisplay = () => authApi.getDisplay().then(({ data }) => data);

/** Roll display of the player, used outside servers with the bot (account install, DMs). */
export default function DisplaySection({ onDirtyChange }: SectionProps) {
	const { t } = useI18n();
	const [saved, setSaved] = useState<ApiUserDisplay>(EMPTY);
	const [value, setValue] = useState<ApiUserDisplay>(EMPTY);
	const [saveFailed, setSaveFailed] = useState(false);
	const [saving, setSaving] = useState(false);
	const [saveSuccess, setSaveSuccess] = useState(false);

	const load = useCallback((data: ApiUserDisplay) => {
		setSaved(data);
		setValue(data);
	}, []);
	const { loaded, failed, retry } = useSectionData(fetchDisplay, load);

	const isDirty = JSON.stringify(value) !== JSON.stringify(saved);
	useDirtyReport(isDirty, onDirtyChange);

	const { rollDisplay, sortOrder, sortPool } = value;
	const invalid = rollDisplay.advanced ? templateError(rollDisplay.template) : undefined;

	const submit = async (event: FormEvent) => {
		event.preventDefault();
		if (invalid) return;
		const sent = value;
		setSaving(true);
		setSaveSuccess(false);
		setSaveFailed(false);
		try {
			const { data } = await authApi.updateDisplay(sent);
			setSaved(data);
			setValue((current) => (current === sent ? data : current));
			setSaveSuccess(true);
		} catch {
			setSaveFailed(true);
		} finally {
			setSaving(false);
		}
	};

	if (failed) return <LoadError message={t("userDisplay.loadError")} onRetry={retry} />;
	if (!loaded) return <LoadingSpinner inline />;
	const reset = () => setValue(saved);

	return (
		<form onSubmit={submit} onReset={reset}>
			<Stack spacing={2}>
				<Typography variant="body2" color="text.secondary">
					{t("userDisplay.description")}
				</Typography>
				{saveFailed && <Alert severity="error">{t("common.unexpectedError")}</Alert>}
				{invalid && <Alert severity="error">{t(invalid)}</Alert>}
				<RollDisplayFields
					value={rollDisplay}
					onChange={(next) => setValue((prev) => ({ ...prev, rollDisplay: next }))}
					sortField={
						<Stack spacing={2}>
							<SortOrderSelect
								value={sortOrder}
								onChange={(next) => setValue((prev) => ({ ...prev, sortOrder: next }))}
							/>
							<SortPoolSelect
								value={sortPool}
								onChange={(next) =>
									setValue((prev) => ({ ...prev, sortPool: next ?? undefined }))
								}
							/>
						</Stack>
					}
				/>
				<RollDisplayPreview rollDisplay={rollDisplay} sortOrder={sortOrder} />
			</Stack>
			<ConfigFormFooter
				isDirty={isDirty}
				saving={saving}
				onReset={reset}
				saveSuccess={saveSuccess}
			/>
		</form>
	);
}
