import type { ApiUserConfig } from "@dicelette/api";
import { userApi } from "@dicelette/api";
import type { TemplateResult } from "@dicelette/types";
import Stack from "@mui/material/Stack";
import { ConfigFormFooter } from "@shared";
import { useCallback, useState } from "react";
import "uniformize";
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
	guildId: string;
	initialConfig: ApiUserConfig["userConfig"];
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export default function UserConfigForm({ guildId, initialConfig }: Props) {
	const general = useGeneralState(guildId, initialConfig);
	const attrs = useAttributesState(
		guildId,
		initialConfig?.attributes ?? {},
		initialConfig?.ignoreNotfound ?? ""
	);
	const snippets = useSnippetsState(
		guildId,
		initialConfig?.snippets ?? {},
		attrs.data,
		attrs.replaceUnknownForValidation
	);
	const saveFn = useCallback(
		(template: TemplateResult) =>
			userApi.updateUserConfig(guildId, { createLinkTemplate: template }),
		[guildId]
	);
	const template = useTemplateState(initialConfig?.createLinkTemplate, saveFn);

	const [saved, setSaved] = useState(() => ({
		general: generalValues(initialConfig),
		attributes: initialConfig?.attributes ?? {},
		ignoreNotfound: initialConfig?.ignoreNotfound ?? "",
		snippets: initialConfig?.snippets ?? {},
		template: initialConfig?.createLinkTemplate ?? DEFAULT_TEMPLATE,
	}));
	const [saving, setSaving] = useState(false);
	const [saveSuccess, setSaveSuccess] = useState(false);

	const dirty = {
		general: !same(general.values, saved.general),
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
		attrs.reset(saved.attributes, saved.ignoreNotfound);
		snippets.reset(saved.snippets);
		template.setValue(saved.template);
	};

	return (
		<Stack spacing={2}>
			<General state={general} />
			<Snippets state={snippets} />
			<Attributes state={attrs} />
			<Links state={template} />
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
