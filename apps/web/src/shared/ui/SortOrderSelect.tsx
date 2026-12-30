import { SortOrder } from "@dicelette/core";
import { Autocomplete, TextField } from "@mui/material";
import { useMemo } from "react";
import { useI18n } from "../i18n";

const SORT_OPTIONS = [
	{ value: SortOrder.Ascending, labelKey: "config.sort.options.ascending" },
	{ value: SortOrder.Descending, labelKey: "config.sort.options.descending" },
] as const;
const POOL_OPTIONS = [
	...SORT_OPTIONS,
	{ value: SortOrder.None, labelKey: "config.sort.options.none" },
] as const;

interface Props<Cleared = never> {
	value?: SortOrder | null;
	onChange: (value: SortOrder | Cleared) => void;
}

interface SelectProps extends Props<null> {
	choices: typeof SORT_OPTIONS | typeof POOL_OPTIONS;
	label: string;
	helperText?: string;
}

function SortSelect({ value, onChange, choices, label, helperText }: SelectProps) {
	const { t } = useI18n();
	const options = useMemo(
		() => choices.map((o) => ({ value: o.value, label: t(o.labelKey) })),
		[choices, t]
	);
	return (
		<Autocomplete
			fullWidth
			size="small"
			options={options}
			getOptionLabel={(s) => s.label}
			value={options.find((s) => s.value === value) ?? null}
			onChange={(_, v) => onChange(v?.value ?? null)}
			renderInput={(params) => (
				<TextField
					{...params}
					label={label}
					helperText={helperText}
					slotProps={{
						...params.slotProps,
						htmlInput: { ...params.slotProps.htmlInput, readOnly: true },
					}}
				/>
			)}
		/>
	);
}

export default function SortOrderSelect({ value, onChange }: Props) {
	const { t } = useI18n();
	return (
		<SortSelect
			value={value}
			onChange={(v) => onChange(v ?? SortOrder.None)}
			choices={SORT_OPTIONS}
			label={t("config.fields.sortOrder")}
		/>
	);
}

/** Order of bulk/shared results; cleared (`null`), they follow the dice order. */
export function SortPoolSelect(props: Props<null>) {
	const { t } = useI18n();
	return (
		<SortSelect
			{...props}
			choices={POOL_OPTIONS}
			label={t("config.fields.sortPool")}
			helperText={t("config.fields.sortPoolHelper")}
		/>
	);
}
