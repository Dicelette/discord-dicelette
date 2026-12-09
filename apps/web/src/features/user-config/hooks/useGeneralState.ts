import { userApi } from "@dicelette/api";
import {
	getUserOption,
	getUserOptionsBySection,
	parseUserOption,
	type UserOptionKey,
	type UserSettingsData,
} from "@dicelette/types";
import { useI18n } from "@shared";
import { useCallback, useMemo, useState } from "react";

export type OptionValue = string | boolean;

export const GENERAL_KEYS = getUserOptionsBySection("general");

export function generalValues(config?: Partial<UserSettingsData> | null) {
	return Object.fromEntries(
		GENERAL_KEYS.map((key) => {
			const def = getUserOption(key);
			return [key, config?.[key] ?? (def.kind === "boolean" ? false : "")];
		})
	) as Record<string, OptionValue>;
}

export function useGeneralState(
	guildId: string,
	initialConfig?: Partial<UserSettingsData> | null
) {
	const { t } = useI18n();
	const [values, setValues] = useState(() => generalValues(initialConfig));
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
		for (const key of GENERAL_KEYS) {
			const error = validate(key, values[key]);
			if (error) newErrors[key] = error;
		}
		setErrors(newErrors);
		if (Object.keys(newErrors).length > 0) return false;
		setSaveError(null);
		try {
			await userApi.updateUserConfig(guildId, values);
			return true;
		} catch {
			setSaveError(t("userConfig.saveError"));
			return false;
		}
	}, [guildId, values, validate, t]);

	const reset = useCallback((next: Record<string, OptionValue>) => {
		setValues(next);
		setErrors({});
		setSaveError(null);
	}, []);

	return useMemo(
		() => ({ values, errors, saveError, setSaveError, onChange, onSave, reset }),
		[values, errors, saveError, onChange, onSave, reset]
	);
}

export type GeneralState = ReturnType<typeof useGeneralState>;
