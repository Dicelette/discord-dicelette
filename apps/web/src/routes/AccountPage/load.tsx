import { Alert, Button } from "@mui/material";
import { useI18n } from "@shared";
import { useCallback, useEffect, useState } from "react";

export interface SectionProps {
	onDirtyChange?: (dirty: boolean) => void;
}

/** Fetches section data once; `failed` stays set until a retry succeeds. */
export function useSectionData<T>(fetch: () => Promise<T>, onLoad: (data: T) => void) {
	const [loaded, setLoaded] = useState(false);
	const [failed, setFailed] = useState(false);
	const [attempt, setAttempt] = useState(0);

	// biome-ignore lint/correctness/useExhaustiveDependencies: attempt is a deliberate re-run trigger
	useEffect(() => {
		let active = true;
		setFailed(false);
		fetch()
			.then((data) => {
				if (!active) return;
				onLoad(data);
				setLoaded(true);
			})
			.catch(() => active && setFailed(true));
		return () => {
			active = false;
		};
	}, [fetch, onLoad, attempt]);

	const retry = useCallback(() => setAttempt((n) => n + 1), []);
	return { loaded, failed, retry };
}

export function LoadError({
	message,
	onRetry,
}: {
	message: string;
	onRetry: () => void;
}) {
	const { t } = useI18n();
	return (
		<Alert
			severity="error"
			action={
				<Button color="inherit" size="small" onClick={onRetry}>
					{t("common.retry")}
				</Button>
			}
		>
			{message}
		</Alert>
	);
}
