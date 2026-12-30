import { validateCustomFormula } from "@dicelette/core";
import type { ApiGuildData } from "@dicelette/types";
import { FormControlLabel, Switch, TextField } from "@mui/material";
import {
	NumberField,
	SortOrderSelect,
	SortPoolSelect,
	TransWithLink,
	useI18n,
} from "@shared";
import { memo } from "react";
import { type Control, Controller } from "react-hook-form";

interface Props {
	control: Control<ApiGuildData>;
}

function DiceBehaviour({ control }: Props) {
	const { t } = useI18n();

	return (
		<div className="grid grid-cols-1 gap-4">
			<Controller
				name="customFormula"
				control={control}
				rules={{
					validate: (value) => {
						if (!value?.trim()) return true;
						const result = validateCustomFormula(value);
						return (
							result.ok ||
							t("config.fields.customFormulaInvalid", { error: result.error })
						);
					},
				}}
				render={({ field, fieldState }) => (
					<TextField
						fullWidth
						size="small"
						label={t("config.fields.customFormula")}
						value={field.value ?? ""}
						onChange={(e) => field.onChange(e.target.value)}
						error={!!fieldState.error}
						helperText={
							fieldState.error ? (
								fieldState.error.message
							) : (
								<TransWithLink
									i18nKey="config.fields.customFormulaHelper"
									href="https://mathjs.org"
									linkText="Mathjs"
								/>
							)
						}
						slotProps={{
							input: { sx: { fontFamily: "var(--code-font-family)" } },
						}}
					/>
				)}
			/>
			<Controller
				name="pity"
				control={control}
				render={({ field }) => (
					<NumberField
						label={t("config.fields.pity")}
						size="small"
						value={field.value ?? null}
						min={0}
						onValueChange={(e) => field.onChange(e ?? undefined)}
						helperText={t("config.fields.pityHelperText")}
					/>
				)}
			/>
			<Controller
				name="sortOrder"
				control={control}
				render={({ field: sort }) => (
					<SortOrderSelect value={sort.value} onChange={sort.onChange} />
				)}
			/>
			<Controller
				name="sortPool"
				control={control}
				render={({ field }) => (
					<SortPoolSelect value={field.value} onChange={field.onChange} />
				)}
			/>
			<Controller
				name="disableCompare"
				control={control}
				render={({ field }) => (
					<FormControlLabel
						control={
							<Switch
								checked={!!field.value}
								onChange={(e) => field.onChange(e.target.checked)}
							/>
						}
						label={t("config.fields.disableCompare")}
					/>
				)}
			/>
		</div>
	);
}

export default memo(DiceBehaviour);
