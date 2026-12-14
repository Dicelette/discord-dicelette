import { describe, expect, it } from "vitest";
import { editPrefixRegex, isRegexSafe } from "../src/redosGuard";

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

describe("isRegexSafe", () => {
	it.each(["^\\(\\((.*)\\)\\)$", "^//(.*)$", "^\\[(.*)\\]$"])("accepts %s", (pattern) => {
		expect(isRegexSafe(pattern, "i")).toBe(true);
	});

	it.each(["^(a+)+$", "(x+x+)+y", "^(\\w+\\s?)*$", "("])("rejects %s", (pattern) => {
		expect(isRegexSafe(pattern)).toBe(false);
	});
});
