import { useI18n } from "@shared";
import { useCallback, useMemo, useState } from "react";
import type { UserConfigApi } from "../api";
import type { SnippetsState } from "../types";
import { useEditableEntriesState } from "./useEditableEntriesState";
import { useValidatedEntryActions } from "./useValidatedEntryActions";

// Encapsulates all snippet-related state and actions for the user-config form.
export function useSnippetsState(
	configApi: UserConfigApi,
	initialSnippets: Record<string, string>,
	attributes: Record<string, number | string>,
	replaceUnknownForValidation: string | undefined
): SnippetsState {
	const { t } = useI18n();
	const entries = useEditableEntriesState<string>(initialSnippets);
	const [warning, setWarningState] = useState<string | null>(null);
	const [entryErrors, setEntryErrors] = useState<Record<string, string>>({});

	const validateSnippets = useCallback(
		async (nextEntries: Record<string, unknown>) => {
			const res = await configApi.validate(
				"snippets",
				nextEntries,
				attributes,
				replaceUnknownForValidation
			);
			return {
				valid: res.data.valid as Record<string, string>,
				errors: res.data.errors as Record<string, unknown>,
			};
		},
		[configApi, attributes, replaceUnknownForValidation]
	);

	const { onAdd, onImportChange } = useValidatedEntryActions<string>({
		newName: entries.state.newName,
		newValue: entries.state.newValue,
		hasDuplicateName: entries.hasDuplicateName,
		generation: entries.generation,
		validateEntries: validateSnippets,
		addEntry: entries.actions.addEntry,
		mergeData: entries.actions.mergeData,
		setAdding: entries.actions.setAdding,
		setAddError: entries.actions.setAddError,
		setError: entries.actions.setError,
		setSuccess: entries.actions.setSuccess,
		getDuplicateMessage: (name: string) => t("userConfig.alreadyExists", { name }),
		getInvalidAddMessage: (name: string, errors: Record<string, unknown>) =>
			errors[name] === undefined ? null : t("userConfig.addInvalidDice", { name }),
		getAddRequestErrorMessage: () => t("userConfig.saveError"),
		getImportErrorMessage: () => t("userConfig.importError"),
		getImportPartialMessage: (ok: number, err: number) =>
			t("userConfig.importPartial", { ok, err }),
	});

	const clearEntryError = useCallback((name: string) => {
		setEntryErrors((current) => {
			if (current[name] === undefined) return current;
			const next = { ...current };
			delete next[name];
			return next;
		});
	}, []);

	const clearRenameErrors = useCallback((oldName: string, newName: string) => {
		setEntryErrors((current) => {
			if (current[oldName] === undefined && current[newName] === undefined)
				return current;
			const { [oldName]: _oldError, [newName]: _newError, ...rest } = current;
			return rest;
		});
	}, []);

	const onDelete = useCallback(
		(key: string) => {
			clearEntryError(key);
			setWarningState(null);
			entries.actions.setSuccess(false);
			entries.actions.deleteEntry(key);
		},
		[clearEntryError, entries.actions.deleteEntry, entries.actions.setSuccess]
	);

	const onRename = useCallback(
		(oldName: string, newName: string): string | null => {
			if (entries.hasDuplicateName(newName, oldName)) {
				return t("userConfig.alreadyExists", { name: newName });
			}
			clearRenameErrors(oldName, newName);
			setWarningState(null);
			entries.actions.setSuccess(false);
			entries.actions.renameEntry(oldName, newName);
			return null;
		},
		[
			entries.hasDuplicateName,
			clearRenameErrors,
			entries.actions.setSuccess,
			entries.actions.renameEntry,
			t,
		]
	);

	const onValueChange = useCallback(
		(name: string, value: string) => {
			clearEntryError(name);
			setWarningState(null);
			entries.actions.setSuccess(false);
			entries.actions.updateEntryValue(name, value);
		},
		[clearEntryError, entries.actions.setSuccess, entries.actions.updateEntryValue]
	);

	const onSave = useCallback(async () => {
		entries.actions.setSaving(true);
		entries.actions.setError(null);
		setWarningState(null);
		entries.actions.setSuccess(false);
		try {
			const validation = await validateSnippets(entries.state.data);
			const validSnippets = validation.valid;
			const rawErrors = validation.errors;
			setEntryErrors(
				Object.fromEntries(
					Object.entries(rawErrors).map(([name, invalidValue]) => [
						name,
						t("userConfig.invalidSnippetHelper", {
							name,
							value: String(invalidValue),
						}),
					])
				)
			);

			const okCount = Object.keys(validSnippets).length;
			const errCount = Object.keys(rawErrors).length;
			if (okCount === 0 && errCount > 0) {
				entries.actions.setError(t("userConfig.saveNoValidSnippets"));
				return false;
			}

			await configApi.update({ snippets: validSnippets });

			if (errCount > 0) {
				setWarningState(t("userConfig.savePartial", { ok: okCount, err: errCount }));
				return false;
			}

			entries.actions.setSuccess(true);
			return true;
		} catch {
			entries.actions.setError(t("userConfig.saveError"));
			return false;
		} finally {
			entries.actions.setSaving(false);
		}
	}, [
		validateSnippets,
		entries.state.data,
		entries.actions.setSaving,
		entries.actions.setError,
		entries.actions.setSuccess,
		configApi,
		t,
	]);

	const setWarning = useCallback((value: string | null) => {
		setWarningState(value);
	}, []);

	const reset = useCallback(
		(data: Record<string, string>) => {
			entries.actions.setData(data);
			setEntryErrors({});
			setWarningState(null);
		},
		[entries.actions.setData]
	);

	return useMemo<SnippetsState>(
		() => ({
			...entries.baseState,
			reset,
			entryErrors,
			warning,
			setWarning,
			onRename,
			onValueChange,
			onDelete,
			onAdd,
			onSave,
			onImportChange,
		}),
		[
			entries.baseState,
			reset,
			entryErrors,
			warning,
			setWarning,
			onRename,
			onValueChange,
			onDelete,
			onAdd,
			onSave,
			onImportChange,
		]
	);
}
