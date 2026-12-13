import { useI18n } from "@shared";
import { useCallback, useMemo, useState } from "react";
import type { UserConfigApi } from "../api";
import type { AttributesState } from "../types";
import { useEditableEntriesState } from "./useEditableEntriesState";
import { useValidatedEntryActions } from "./useValidatedEntryActions";

export interface AttributesStateWithExtras extends AttributesState {
	normalizedReplaceUnknown: string;
	replaceUnknownForValidation: string | undefined;
	reset: (data: Record<string, number | string>, ignoreNotfound: string) => void;
}

/**
 * Encapsulates all attribute-related state and actions for the user-config form.
 * Also exposes derived values needed by the snippets hook.
 */
export function useAttributesState(
	configApi: UserConfigApi,
	initialAttributes: Record<string, number | string>,
	initialReplaceUnknown: string
): AttributesStateWithExtras {
	const { t } = useI18n();
	const entries = useEditableEntriesState<number | string>(initialAttributes);
	const [replaceUnknown, setReplaceUnknownState] = useState(initialReplaceUnknown);

	const normalizedReplaceUnknown = replaceUnknown.trim();
	const replaceUnknownForValidation = normalizedReplaceUnknown || undefined;

	const validateAttributes = useCallback(
		async (nextEntries: Record<string, unknown>) => {
			const res = await configApi.validate("attributes", nextEntries);
			return {
				valid: res.data.valid as Record<string, number | string>,
				errors: res.data.errors as Record<string, unknown>,
			};
		},
		[configApi]
	);

	const { onAdd, onImportChange } = useValidatedEntryActions<number | string>({
		newName: entries.state.newName,
		newValue: entries.state.newValue,
		hasDuplicateName: entries.hasDuplicateName,
		generation: entries.generation,
		validateEntries: validateAttributes,
		addEntry: entries.actions.addEntry,
		mergeData: entries.actions.mergeData,
		setAdding: entries.actions.setAdding,
		setAddError: entries.actions.setAddError,
		setError: entries.actions.setError,
		setSuccess: entries.actions.setSuccess,
		getDuplicateMessage: (name: string) => t("userConfig.alreadyExists", { name }),
		getInvalidAddMessage: (name: string, errors: Record<string, unknown>) => {
			if (errors[name] === undefined) return null;
			return errors[name] === "containsHyphen"
				? t("userConfig.attrHyphenError")
				: t("userConfig.addInvalidAttr", { name });
		},
		getAddRequestErrorMessage: () => t("userConfig.saveError"),
		getImportErrorMessage: () => t("userConfig.importError"),
		getImportPartialMessage: (ok: number, err: number) =>
			t("userConfig.importPartial", { ok, err }),
	});

	const onDelete = useCallback(
		(key: string) => {
			entries.actions.deleteEntry(key);
		},
		[entries.actions.deleteEntry]
	);

	const onRename = useCallback(
		(oldName: string, newName: string): string | null => {
			if (entries.hasDuplicateName(newName, oldName)) {
				return t("userConfig.alreadyExists", { name: newName });
			}
			entries.actions.renameEntry(oldName, newName);
			return null;
		},
		[entries.hasDuplicateName, entries.actions.renameEntry, t]
	);

	const onValueChange = useCallback(
		(name: string, value: string) => {
			entries.actions.updateEntryValue(name, value);
		},
		[entries.actions.updateEntryValue]
	);

	const onSave = useCallback(async () => {
		entries.actions.setSaving(true);
		entries.actions.setError(null);
		try {
			await configApi.update({
				attributes: entries.state.data,
				ignoreNotfound: normalizedReplaceUnknown,
			});
			entries.actions.setSuccess(true);
			return true;
		} catch {
			entries.actions.setError(t("userConfig.saveError"));
			return false;
		} finally {
			entries.actions.setSaving(false);
		}
	}, [
		configApi,
		entries.state.data,
		normalizedReplaceUnknown,
		entries.actions.setSaving,
		entries.actions.setError,
		entries.actions.setSuccess,
		t,
	]);

	const setReplaceUnknown = useCallback((value: string) => {
		setReplaceUnknownState(value);
	}, []);

	const reset = useCallback(
		(data: Record<string, number | string>, ignoreNotfound: string) => {
			entries.actions.setData(data);
			setReplaceUnknownState(ignoreNotfound);
		},
		[entries.actions.setData]
	);

	return useMemo<AttributesStateWithExtras>(
		() => ({
			...entries.baseState,
			replaceUnknown,
			setReplaceUnknown,
			onRename,
			onValueChange,
			onDelete,
			onAdd,
			onSave,
			onImportChange,
			reset,
			normalizedReplaceUnknown,
			replaceUnknownForValidation,
		}),
		[
			entries.baseState,
			replaceUnknown,
			setReplaceUnknown,
			onRename,
			onValueChange,
			onDelete,
			onAdd,
			onSave,
			onImportChange,
			reset,
			normalizedReplaceUnknown,
			replaceUnknownForValidation,
		]
	);
}
