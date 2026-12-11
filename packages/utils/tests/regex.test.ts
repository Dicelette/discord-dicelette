import { describe, expect, it } from "vitest";
import {
	bareComment,
	cleanAvatarUrl,
	DICE_COMPILED_PATTERNS,
	DICE_PATTERNS,
	NAME_MENTION_PATTERN,
	QUERY_URL_PATTERNS,
	stripBareComment,
	verifyAvatarUrl,
} from "../src/regex";

describe("verifyAvatarUrl", () => {
	it("should return the URL for valid HTTPS avatar URLs", () => {
		const validUrls = [
			"https://cdn.discordapp.com/avatars/123/abc.png",
			"https://example.com/avatar/user.jpg",
			"https://cdn.example.com/path/to/image.jpeg",
			"https://site.com/avatar.gif",
			"https://example.com/image.webp",
		];

		for (const url of validUrls) {
			expect(verifyAvatarUrl(url)).toBe(url);
		}
	});

	it("should return false for empty strings", () => {
		expect(verifyAvatarUrl("")).toBe(false);
	});

	it("should return false for invalid URLs", () => {
		const invalidUrls = [
			"http://example.com/avatar.png", // HTTP not HTTPS
			"https://example.com/avatar.txt", // Invalid extension
			"not-a-url",
			"https://example.com/noextension",
		];

		for (const url of invalidUrls) {
			expect(verifyAvatarUrl(url)).toBe(false);
		}
	});

	it("should accept attachment:// URLs with valid extensions", () => {
		const attachmentUrls = [
			"attachment://image.png",
			"attachment://avatar.jpg",
			"attachment://photo.jpeg",
			"attachment://animated.gif",
			"attachment://picture.webp",
		];

		for (const url of attachmentUrls) {
			expect(verifyAvatarUrl(url)).toBe(url);
		}
	});

	it("should reject attachment:// URLs with invalid extensions", () => {
		expect(verifyAvatarUrl("attachment://file.txt")).toBe(false);
		expect(verifyAvatarUrl("attachment://document.pdf")).toBe(false);
	});
});

describe("cleanAvatarUrl", () => {
	it("should remove query parameters from Discord CDN URLs", () => {
		const urls = [
			{
				expected: "https://cdn.discordapp.com/avatars/123/abc.png",
				input: "https://cdn.discordapp.com/avatars/123/abc.png?size=256",
			},
			{
				expected: "https://media.discordapp.net/attachments/123/456/image.jpg",
				input: "https://media.discordapp.net/attachments/123/456/image.jpg?width=400",
			},
			{
				expected: "https://cdn.discordapp.com/icons/guild/icon.webp",
				input: "https://cdn.discordapp.com/icons/guild/icon.webp?v=1",
			},
		];

		for (const { input, expected } of urls) {
			expect(cleanAvatarUrl(input)).toBe(expected);
		}
	});

	it("should return non-Discord URLs unchanged", () => {
		const urls = [
			"https://example.com/avatar.png?size=256",
			"https://other-cdn.com/image.jpg?v=1",
			"attachment://photo.png",
		];

		for (const url of urls) {
			expect(cleanAvatarUrl(url)).toBe(url);
		}
	});

	it("should handle URLs without query parameters", () => {
		const url = "https://cdn.discordapp.com/avatars/123/abc.png";
		expect(cleanAvatarUrl(url)).toBe(url);
	});
});

describe("COMPILED_PATTERNS", () => {
	it("should have COMPARATOR pattern that matches comparison signs", () => {
		const tests = [
			{ comparator: "10", input: ">10", sign: ">" },
			{ comparator: "5", input: ">=5", sign: ">=" },
			{ comparator: "20", input: "<20", sign: "<" },
			{ comparator: "15", input: "<=15", sign: "<=" },
			{ comparator: "8", input: "==8", sign: "==" },
			{ comparator: "7", input: "!=7", sign: "!=" },
		];

		for (const { input, sign, comparator } of tests) {
			const match = DICE_COMPILED_PATTERNS.COMPARATOR.exec(input);
			expect(match?.groups?.sign).toBe(sign);
			expect(match?.groups?.comparator).toBe(comparator);
		}
	});

	it("should have PUNCTUATION_ENCLOSED pattern that matches content between punctuation", () => {
		const text = "(hello) [world] {test}";
		// @ts-expect-error For test is fine to ignore the global flag issue
		const matches = [...text.matchAll(QUERY_URL_PATTERNS.PUNCTUATION_ENCLOSED)];

		expect(matches.length).toBeGreaterThan(0);
		expect(matches[0].groups?.open).toBe("(");
		expect(matches[0].groups?.enclosed).toBe("hello");
		expect(matches[0].groups?.close).toBe(")");
	});

	it("should have QUERY_PARAMS pattern that matches query strings", () => {
		const url = "https://example.com/path?key=value&other=test";
		const cleaned = url.replace(QUERY_URL_PATTERNS.QUERY_PARAMS, "");

		expect(cleaned).toBe("https://example.com/path");
	});
});

describe("DICE_PATTERNS", () => {
	it("should match bracketed content with BRACKET_ROLL", () => {
		const tests = [
			{ expected: "2d6+3", input: "[2d6+3]" },
			{ expected: "1d20", input: "[1d20]" },
			{ expected: "3d8", input: "test [3d8] more" },
		];

		for (const { input, expected } of tests) {
			const match = DICE_PATTERNS.BRACKET_ROLL.exec(input);
			expect(match?.[1]).toBe(expected);
		}
	});

	it("should match dice values with DICE_VALUE", () => {
		const validDice = ["1d20", "2d6", "d10", "#d8"];

		for (const dice of validDice) {
			expect(DICE_PATTERNS.DICE_VALUE.test(dice)).toBe(true);
		}
	});

	it("should extract comments with GLOBAL_COMMENTS", () => {
		const tests = [
			{ expected: "attack roll", input: "# attack roll" },
			{ expected: "damage", input: "#damage" },
			{ expected: "saving throw", input: "1d20 # saving throw" },
		];

		for (const { input, expected } of tests) {
			const match = DICE_PATTERNS.GLOBAL_COMMENTS.exec(input);
			expect(match?.[1]).toBe(expected);
		}
	});

	it("should match message format with DETECT_DICE_MESSAGE", () => {
		const tests = ["strength 1d20+5", "attack {exp} with modifier", "skill.name 2d6"];

		for (const test of tests) {
			expect(DICE_PATTERNS.DETECT_DICE_MESSAGE.test(test)).toBe(true);
		}
	});
});

describe("bareComment / stripBareComment", () => {
	it("still splits a plain dice message on its trailing free text", () => {
		expect(bareComment("1d20+5 attack roll")).toBe("attack roll");
		expect(stripBareComment("1d20+5 attack roll")).toBe("1d20+5");
	});

	it("never cuts into a {{...}} formula block", () => {
		// A custom formula expanded before stat substitution keeps its spaces; splitting
		// there would leave `$stat` tokens in the "comment" and out of the dice.
		const dice = "1d100<={{($vita + $combat) >= 85 ? 85 : ($vita + $combat)}}";
		expect(bareComment(dice)).toBeUndefined();
		expect(stripBareComment(dice)).toBe(dice);
	});

	it("still finds the comment that follows a spaced formula block", () => {
		const dice = "1d100<={{($vita + $combat) >= 85 ? 85 : ($vita + $combat)}} mon jet";
		expect(bareComment(dice)).toBe("mon jet");
		expect(stripBareComment(dice)).toBe(
			"1d100<={{($vita + $combat) >= 85 ? 85 : ($vita + $combat)}}"
		);
	});

	it("tolerates a {cs:...} block nested in the formula", () => {
		const dice = "1d100<={{($vita) >= 85 ? 85{cs:>= 5} : ($vita)}} bonus";
		expect(bareComment(dice)).toBe("bonus");
	});

	it("returns undefined when there is nothing after the dice", () => {
		expect(bareComment("1d20+5")).toBeUndefined();
		expect(stripBareComment("1d20+5")).toBe("1d20+5");
	});
});

describe("NAME_MENTION_PATTERN", () => {
	it("detects mentions and profile links", () => {
		for (const name of [
			"<@123>",
			"Bob (<@!123>)",
			"<@&45>",
			"<#67>",
			"[x](https://discord.com/users/1)",
		])
			expect(NAME_MENTION_PATTERN.test(name)).toBe(true);
	});

	it("allows plain names", () => {
		for (const name of ["Aria", "Bob (le grand)", "Zed [x]", "@Bob", "<3"])
			expect(NAME_MENTION_PATTERN.test(name)).toBe(false);
	});
});
