import { describe, expect, it } from "vitest";
import { selfRegisterAllowance, selfRegisterValue } from "../src/selfRegister";

describe("selfRegisterAllowance", () => {
	it.each([
		[undefined, false, false, false],
		[false, false, false, false],
		[true, true, false, false],
		["moderation", true, false, true],
		["true_channel", true, true, false],
		["moderation_channel", true, true, true],
		["123456789012345678", true, false, true],
	])("%s", (value, allowSelfRegister, disallowChannel, moderation) => {
		expect(selfRegisterAllowance(value)).toEqual({
			allowSelfRegister,
			disallowChannel,
			moderation,
		});
	});

	it.each([false, true, "moderation", "true_channel", "moderation_channel"])(
		"round-trips %s",
		(value) => {
			expect(selfRegisterValue(selfRegisterAllowance(value))).toBe(value);
		}
	);

	it("drops options when disallowed", () => {
		expect(
			selfRegisterValue({
				allowSelfRegister: false,
				disallowChannel: true,
				moderation: true,
			})
		).toBe(false);
	});
});
