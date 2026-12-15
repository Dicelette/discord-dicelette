import { describe, expect, it } from "vitest";
import { csvImportSchema, favoritesSchema, templateBodySchema } from "../schemas";

const id = "123456789012345678";

describe("request schemas", () => {
	it("checks favorites", () => {
		expect(favoritesSchema.safeParse({ favoris: [id] }).success).toBe(true);
		expect(favoritesSchema.safeParse({ favoris: ["x"] }).success).toBe(false);
		expect(favoritesSchema.safeParse({ favoris: Array(201).fill(id) }).success).toBe(
			false
		);
	});

	it("checks template imports", () => {
		expect(
			templateBodySchema.safeParse({ template: {}, channelId: id, publicChannelId: "" })
				.success
		).toBe(true);
		expect(templateBodySchema.safeParse({ template: {}, channelId: "" }).success).toBe(
			false
		);
	});

	it("checks CSV imports", () => {
		expect(csvImportSchema.safeParse({ csvText: "a;b" }).success).toBe(true);
		expect(csvImportSchema.safeParse({ csvText: "" }).success).toBe(false);
	});
});
