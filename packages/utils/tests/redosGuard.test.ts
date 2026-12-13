import { describe, expect, it } from "vitest";
import { editPrefixRegex } from "../src/redosGuard";

describe("editPrefixRegex", () => {
	it("escapes a plain prefix", () => {
		expect(editPrefixRegex("c(")?.test("c( new comment")).toBe(true);
		expect(editPrefixRegex("a+")?.test("aa")).toBe(false);
	});

	it("keeps a safe regex prefix", () => {
		expect(editPrefixRegex("$/^>(.*)/$")?.test(">comment")).toBe(true);
	});

	it("rejects a catastrophic regex prefix", () => {
		expect(editPrefixRegex("$/^(a+)+$/$")).toBeUndefined();
	});
});
