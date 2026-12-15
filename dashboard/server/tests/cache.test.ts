import { describe, expect, it } from "vitest";
import { charCache, permCache } from "../types";

describe("guild caches", () => {
	it("drops every entry of a guild", () => {
		charCache.set("g1:u1", []);
		charCache.set("g1:*all*", []);
		charCache.set("g2:u1", []);
		charCache.deleteGuild("g1");
		expect(charCache.get("g1:u1")).toBeUndefined();
		expect(charCache.get("g1:*all*")).toBeUndefined();
		expect(charCache.get("g2:u1")).toEqual([]);
	});

	it("keeps an overwritten entry in its guild index", () => {
		permCache.set("u1:g3", true);
		permCache.set("u1:g3", false);
		expect(permCache.get("u1:g3")).toBe(false);
		permCache.deleteGuild("g3");
		expect(permCache.get("u1:g3")).toBeUndefined();
	});
});
