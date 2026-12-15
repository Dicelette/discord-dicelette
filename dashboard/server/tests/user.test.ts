import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createUserRouter } from "../guilds/user";
import { GUILD_ID, MANAGER_ID, mockDeps, serve } from "./helpers";

const deps = mockDeps();
let member: Awaited<ReturnType<typeof serve>>;

beforeAll(async () => {
	member = await serve(createUserRouter(deps), MANAGER_ID);
});

afterAll(() => member.close());

const template = {
	results: "{{info}} {{result}}",
	final: "",
	joinResult: "; ",
	format: { name: "", info: "", dice: "", originalDice: "", character: "" },
};

describe("PATCH /user-config", () => {
	it("stores a valid link template", async () => {
		const res = await member.request("PATCH", "/user-config", {
			createLinkTemplate: template,
		});
		expect(res.status).toBe(200);
		expect(deps.userSettings.get(GUILD_ID, MANAGER_ID)?.createLinkTemplate).toEqual(
			template
		);
	});

	it("refuses a malformed link template", async () => {
		const res = await member.request("PATCH", "/user-config", {
			createLinkTemplate: { results: 1 },
		});
		expect(res.status).toBe(400);
		expect(res.body.error).toContain("Invalid createLinkTemplate");
		expect(deps.userSettings.get(GUILD_ID, MANAGER_ID)?.createLinkTemplate).toEqual(
			template
		);
	});
});
