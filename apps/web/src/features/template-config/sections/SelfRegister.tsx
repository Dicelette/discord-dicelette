import {
	type ApiGuildData,
	SELF_REGISTER_LEGACY_CHANNEL,
	type SelfRegisterAllowance,
} from "@dicelette/types";
import { selfRegisterAllowance, selfRegisterValue } from "@dicelette/utils";
import { FormControlLabel, Switch } from "@mui/material";
import { type Channel, ChannelSelect, SectionTitle, useI18n } from "@shared";
import { type Control, useController } from "react-hook-form";

interface Props {
	control: Control<ApiGuildData>;
	textChannels: Channel[];
	allChannels?: Channel[];
}

export default function SelfRegister({ control, textChannels, allChannels }: Props) {
	const { t } = useI18n();
	const { field } = useController({
		name: "allowSelfRegister",
		control,
	});

	const { field: validationChannel } = useController({
		name: "validationChannel",
		control,
	});

	const allowance = selfRegisterAllowance(field.value);
	/** Older settings stored the moderation channel id in place of the mode. */
	const legacyChannel =
		typeof field.value === "string" && SELF_REGISTER_LEGACY_CHANNEL.test(field.value)
			? field.value
			: undefined;
	const channel = validationChannel.value || legacyChannel;
	const toggle = (key: keyof SelfRegisterAllowance, label: string, disabled = false) => (
		<FormControlLabel
			disabled={disabled}
			control={
				<Switch
					checked={allowance[key]}
					onChange={(_, checked) => {
						if (legacyChannel && !validationChannel.value)
							validationChannel.onChange(legacyChannel);
						field.onChange(selfRegisterValue({ ...allowance, [key]: checked }));
					}}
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
						{allowance.moderation && (
							<ChannelSelect
								label={t("config.fields.validationChannel")}
								value={channel}
								channels={textChannels}
								allChannels={allChannels}
								onChange={(value) => validationChannel.onChange(value ?? "")}
							/>
						)}
					</>
				)}
			</div>
		</>
	);
}
