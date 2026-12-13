import type { ApiGuildData } from "@dicelette/types";
import {
	type SelfRegisterAllowance,
	selfRegisterAllowance,
	selfRegisterValue,
} from "@dicelette/utils";
import { FormControlLabel, Switch } from "@mui/material";
import { SectionTitle, useI18n } from "@shared";
import { type Control, useController } from "react-hook-form";

interface Props {
	control: Control<ApiGuildData>;
}

export default function SelfRegister({ control }: Props) {
	const { t } = useI18n();
	const { field } = useController({
		name: "allowSelfRegister",
		control,
	});

	const allowance = selfRegisterAllowance(field.value);
	const toggle = (key: keyof SelfRegisterAllowance, label: string, disabled = false) => (
		<FormControlLabel
			disabled={disabled}
			control={
				<Switch
					checked={allowance[key]}
					onChange={(_, checked) =>
						field.onChange(selfRegisterValue({ ...allowance, [key]: checked }))
					}
				/>
			}
			label={t(label)}
		/>
	);

	return (
		<>
			<SectionTitle>{t("config.sections.selfRegister")}</SectionTitle>
			<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
				{toggle("allowSelfRegister", "config.fields.allowSelfRegister")}
				{allowance.allowSelfRegister && (
					<>
						{toggle("moderation", "config.fields.selfRegisterModeration")}
						{toggle("disallowChannel", "config.fields.selfRegisterDisallowChannel")}
					</>
				)}
			</div>
		</>
	);
}
