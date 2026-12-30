import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createConfigRouter } from "../guilds/config";
import { permCache } from "../types";
import { ADMIN_ID, CHANNEL_ID, GUILD_ID, MANAGER_ID, mockDeps, serve } from "./helpers";

const deps = mockDeps();
let admin: Awaited<ReturnType<typeof serve>>;
let manager: Awaited<ReturnType<typeof serve>>;

beforeAll(async () => {
	admin = await serve(createConfigRouter(deps), ADMIN_ID, "/config");
	manager = await serve(createConfigRouter(deps), MANAGER_ID, "/config");
});

afterAll(() => {
	admin.close();
	manager.close();
	permCache.deleteGuild(GUILD_ID);
});

const stored = () => deps.settings.get(GUILD_ID);

describe("PATCH /config", () => {
	it("stores valid values", async () => {
		const res = await admin.request("PATCH", "", {
			lang: "fr",
			logs: CHANNEL_ID,
			deleteAfter: 60_000,
			pity: 3,
			hiddenRoll: true,
			autoRole: { dice: CHANNEL_ID, stats: "" },
			stripOOC: { regex: "^\\(\\((.*)\\)\\)$", timer: 0, categoryId: [CHANNEL_ID] },
			customFormula: "$+1",
			sortOrder: "sa",
			sortPool: "none",
			allowSelfRegister: "moderation_channel",
		});
		expect(res.status).toBe(200);
		expect(stored()).toMatchObject({
			lang: "fr",
			logs: CHANNEL_ID,
			deleteAfter: 60_000,
			autoRole: { dice: CHANNEL_ID },
			customFormula: "$+1",
			sortPool: "none",
		});
		expect(stored()?.autoRole).not.toHaveProperty("stats");
	});

	it("deletes emptied values and the unsorted order", async () => {
		const res = await admin.request("PATCH", "", {
			logs: "",
			pity: null,
			sortOrder: "none",
			sortPool: null,
		});
		expect(res.status).toBe(200);
		expect(stored()).not.toHaveProperty("logs");
		expect(stored()).not.toHaveProperty("pity");
		expect(stored()).not.toHaveProperty("sortOrder");
		expect(stored()).not.toHaveProperty("sortPool");
	});

	it("ignores unknown keys", async () => {
		const res = await admin.request("PATCH", "", { user: { evil: [] }, converted: true });
		expect(res.status).toBe(200);
		expect(stored()?.user).toEqual({});
		expect(stored()).not.toHaveProperty("converted");
	});

	it.each([
		[{ lang: "xx" }, "lang"],
		[{ logs: "general" }, "logs"],
		[{ deleteAfter: -1 }, "deleteAfter"],
		[{ deleteAfter: { a: 1 } }, "deleteAfter"],
		[{ pity: 1e9 }, "pity"],
		[{ stripOOC: { regex: "^(a+)+$" } }, "stripOOC.regex"],
		[{ customFormula: "((" }, "customFormula"],
		[{ createLinkTemplate: { final: "" } }, "createLinkTemplate"],
		[{ rollDisplay: "x" }, "rollDisplay"],
		[{ autoRole: { evil: CHANNEL_ID } }, "autoRole"],
	])("refuses %j", async (body, field) => {
		const before = structuredClone(stored());
		const res = await admin.request("PATCH", "", body);
		expect(res.status).toBe(400);
		expect(res.body.error).toContain(`Invalid ${field}`);
		expect(stored()).toEqual(before);
	});

	it("refuses a body that isn't an object", async () => {
		expect((await admin.request("PATCH", "", [1])).status).toBe(400);
	});

	it("lets only administrators change dashboard access", async () => {
		expect(
			(await manager.request("PATCH", "", { dashboardAccess: [CHANNEL_ID] })).status
		).toBe(403);
		expect(
			(await admin.request("PATCH", "", { dashboardAccess: [CHANNEL_ID] })).status
		).toBe(200);
		expect(stored()?.dashboardAccess).toEqual([CHANNEL_ID]);
	});
});
