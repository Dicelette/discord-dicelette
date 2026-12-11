import { SortOrder } from "@dicelette/core";
import { Autocomplete, TextField } from "@mui/material";
import { useMemo } from "react";
import { useI18n } from "../i18n";

const SORT_OPTIONS = [
	{ value: SortOrder.Ascending, labelKey: "config.sort.options.ascending" },
	{ value: SortOrder.Descending, labelKey: "config.sort.options.descending" },
] as const;

interface Props {
	value?: SortOrder;
	onChange: (value: SortOrder) => void;
}

export default function SortOrderSelect({ value, onChange }: Props) {
	const { t } = useI18n();
	const options = useMemo(
		() => SORT_OPTIONS.map((o) => ({ value: o.value, label: t(o.labelKey) })),
		[t]
	);
	return (
		<Autocomplete
			fullWidth
			size="small"
			options={options}
			getOptionLabel={(s) => s.label}
			value={options.find((s) => s.value === value) ?? null}
			onChange={(_, v) => onChange(v?.value ?? SortOrder.None)}
			renderInput={(params) => (
				<TextField
					{...params}
					label={t("config.fields.sortOrder")}
					slotProps={{
						...params.slotProps,
						htmlInput: { ...params.slotProps.htmlInput, readOnly: true },
					}}
				/>
			)}
		/>
	);
}
