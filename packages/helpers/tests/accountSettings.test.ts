import type { EClient } from "@dicelette/client";
import { SortOrder } from "@dicelette/core";
import { describe, expect, it } from "vitest";
import { getSortOrder, getUserSettings } from "../src/guild_context";

const account = {
	attributes: { force: 3 },
	customFormula: "$*2",
	ignoreNotfound: "0",
	snippets: { atk: "1d20" },
	sortOrder: SortOrder.Descending,
	sortPool: SortOrder.None,
};
const guild = { customFormula: "$+1", snippets: { def: "1d6" } };

const client = {
	settings: {
		get: (_guildId: string, key: string) =>
			key === "sortPool" ? SortOrder.Descending : SortOrder.Ascending,
	},
	userPreferences: { get: () => account },
	userSettings: { get: () => guild },
} as unknown as EClient;

describe("account settings", () => {
	it("are used as is outside servers", () => {
		expect(getUserSettings(client, undefined, "u")).toBe(account);
		expect(getSortOrder(client, null, "u")).toBe(SortOrder.Descending);
		expect(getSortOrder(client, null, "u", "sortPool")).toBe(SortOrder.None);
	});

	it("only fill the unset options on a server", () => {
		expect(getUserSettings(client, "g", "u")).toEqual({
			customFormula: "$+1",
			ignoreNotfound: "0",
			snippets: { def: "1d6" },
		});
		expect(getSortOrder(client, "g", "u")).toBe(SortOrder.Ascending);
		expect(getSortOrder(client, "g", "u", "sortPool")).toBe(SortOrder.Descending);
	});
});
