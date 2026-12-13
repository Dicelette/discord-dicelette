import {
	SELF_REGISTER_LEGACY_CHANNEL,
	type SelfRegisterAllowance,
} from "@dicelette/types";

/** Reads the `allowSelfRegister` setting: `true`, `"moderation"`, `"true_channel"` or `"moderation_channel"`. */
export function selfRegisterAllowance(value?: string | boolean): SelfRegisterAllowance {
	if (typeof value !== "string")
		return {
			allowSelfRegister: value === true,
			disallowChannel: false,
			moderation: false,
		};
	const [mode, channel] = value.split("_");
	return {
		allowSelfRegister: mode !== "false",
		disallowChannel: channel === "channel",
		moderation: mode === "moderation" || SELF_REGISTER_LEGACY_CHANNEL.test(value),
	};
}

/** Inverse of `selfRegisterAllowance`. */
export function selfRegisterValue({
	allowSelfRegister,
	disallowChannel,
	moderation,
}: SelfRegisterAllowance): string | boolean {
	if (!allowSelfRegister) return false;
	const mode = moderation ? "moderation" : "true";
	if (disallowChannel) return `${mode}_channel`;
	return moderation ? mode : true;
}
