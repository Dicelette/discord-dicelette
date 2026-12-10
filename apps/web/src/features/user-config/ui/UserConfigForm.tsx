import type { SortOrder } from "@dicelette/core";
import type { AccountSettings, TemplateResult, UserSettingsData } from "@dicelette/types";
import Stack from "@mui/material/Stack";
import { ConfigFormFooter, SortOrderSelect } from "@shared";
import { useCallback, useMemo, useState } from "react";
import "uniformize";
import { accountConfigApi, guildConfigApi } from "../api";
import {
	generalValues,
	useAttributesState,
	useGeneralState,
	useSnippetsState,
	useTemplateState,
} from "../hooks";
import { DEFAULT_TEMPLATE } from "../utils";
import { Attributes, General, Links, Snippets } from "./sections";

interface Props {
	/** Without a server, edits the account settings (used outside servers). */
	guildId?: string;
	initialConfig: (Partial<UserSettingsData> & AccountSettings) | null;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export default function UserConfigForm({ guildId, initialConfig }: Props) {
	const configApi = useMemo(
		() => (guildId ? guildConfigApi(guildId) : accountConfigApi),
		[guildId]
	);
	const general = useGeneralState(configApi, initialConfig);
	const attrs = useAttributesState(
		configApi,
		initialConfig?.attributes ?? {},
		initialConfig?.ignoreNotfound ?? ""
	);
	const snippets = useSnippetsState(
		configApi,
		initialConfig?.snippets ?? {},
		attrs.data,
		attrs.replaceUnknownForValidation
	);
	const saveFn = useCallback(
		(template: TemplateResult) => configApi.update({ createLinkTemplate: template }),
		[configApi]
	);
	const template = useTemplateState(initialConfig?.createLinkTemplate, saveFn);

	const [sortOrder, setSortOrder] = useState(initialConfig?.sortOrder);
	const [saved, setSaved] = useState(() => ({
		general: generalValues(initialConfig),
		sortOrder: initialConfig?.sortOrder,
		attributes: initialConfig?.attributes ?? {},
		ignoreNotfound: initialConfig?.ignoreNotfound ?? "",
		snippets: initialConfig?.snippets ?? {},
		template: initialConfig?.createLinkTemplate ?? DEFAULT_TEMPLATE,
	}));
	const [saving, setSaving] = useState(false);
	const [saveSuccess, setSaveSuccess] = useState(false);

	const dirty = {
		general: !same(general.values, saved.general),
		sortOrder: sortOrder !== saved.sortOrder,
		attributes:
			!same(attrs.data, saved.attributes) ||
			attrs.replaceUnknown !== saved.ignoreNotfound,
		snippets: !same(snippets.data, saved.snippets),
		template: !same(template.value, saved.template),
	};
	const isDirty = Object.values(dirty).some(Boolean);

	const onSave = async () => {
		setSaving(true);
		setSaveSuccess(false);
		const next = { ...saved };
		let ok = true;
		// Sequential: every section patches the same user config server-side.
		if (dirty.general) {
			if (await general.onSave()) next.general = general.values;
			else ok = false;
		}
		if (dirty.sortOrder) {
			try {
				await configApi.update({ sortOrder: sortOrder ?? null });
				next.sortOrder = sortOrder;
			} catch {
				ok = false;
			}
		}
		if (dirty.attributes) {
			if (await attrs.onSave()) {
				next.attributes = attrs.data;
				next.ignoreNotfound = attrs.replaceUnknown;
			} else ok = false;
		}
		if (dirty.snippets) {
			if (await snippets.onSave()) next.snippets = snippets.data;
			else ok = false;
		}
		if (dirty.template) {
			if (await template.onSave()) next.template = template.value;
			else ok = false;
		}
		setSaved(next);
		setSaving(false);
		setSaveSuccess(ok);
	};

	const onReset = () => {
		general.reset(saved.general);
		setSortOrder(saved.sortOrder);
		attrs.reset(saved.attributes, saved.ignoreNotfound);
		snippets.reset(saved.snippets);
		template.setValue(saved.template);
	};

	return (
		<Stack spacing={2}>
			<General state={general}>
				{!guildId && (
					<SortOrderSelect
						value={sortOrder}
						onChange={(value: SortOrder) => setSortOrder(value)}
					/>
				)}
			</General>
			<Snippets state={snippets} />
			<Attributes state={attrs} />
			{guildId && <Links state={template} />}
			<ConfigFormFooter
				isDirty={isDirty}
				saving={saving}
				onSave={onSave}
				onReset={onReset}
				saveSuccess={saveSuccess}
			/>
		</Stack>
	);
}
