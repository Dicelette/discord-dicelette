import {
	getUserOption,
	getUserOptionsBySection,
	parseUserOption,
	type UserOptionKey,
	type UserSettingsData,
} from "@dicelette/types";
import { useI18n } from "@shared";
import { useCallback, useMemo, useState } from "react";
import type { UserConfigApi } from "../api";

export type OptionValue = string | boolean;

export function generalValues(
	config?: Partial<UserSettingsData> | null,
	account = false
) {
	return Object.fromEntries(
		getUserOptionsBySection("general", account).map((key) => {
			const def = getUserOption(key);
			return [key, config?.[key] ?? (def.kind === "boolean" ? false : "")];
		})
	) as Record<string, OptionValue>;
}

export function useGeneralState(
	configApi: UserConfigApi,
	initialConfig?: Partial<UserSettingsData> | null,
	account = false
) {
	const { t } = useI18n();
	const keys = useMemo(() => getUserOptionsBySection("general", account), [account]);
	const [values, setValues] = useState(() => generalValues(initialConfig, account));
	const [errors, setErrors] = useState<Record<string, string>>({});
	const [saveError, setSaveError] = useState<string | null>(null);

	const validate = useCallback(
		(key: UserOptionKey, value: OptionValue) => {
			const parsed = parseUserOption(key, value);
			return parsed.ok ? null : t("userConfig.optionInvalid", { error: parsed.error });
		},
		[t]
	);

	const onChange = useCallback(
		(key: UserOptionKey, value: OptionValue) => {
			setValues((prev) => ({ ...prev, [key]: value }));
			setSaveError(null);
			setErrors((prev) => {
				const { [key]: _removed, ...rest } = prev;
				const error = validate(key, value);
				return error ? { ...rest, [key]: error } : rest;
			});
		},
		[validate]
	);

	const onSave = useCallback(async () => {
		const newErrors: Record<string, string> = {};
		for (const key of keys) {
			const error = validate(key, values[key]);
			if (error) newErrors[key] = error;
		}
		setErrors(newErrors);
		if (Object.keys(newErrors).length > 0) return false;
		setSaveError(null);
		try {
			await configApi.update(values);
			return true;
		} catch {
			setSaveError(t("userConfig.saveError"));
			return false;
		}
	}, [configApi, keys, values, validate, t]);

	const reset = useCallback((next: Record<string, OptionValue>) => {
		setValues(next);
		setErrors({});
		setSaveError(null);
	}, []);

	return useMemo(
		() => ({ keys, values, errors, saveError, setSaveError, onChange, onSave, reset }),
		[keys, values, errors, saveError, onChange, onSave, reset]
	);
}

export type GeneralState = ReturnType<typeof useGeneralState>;
