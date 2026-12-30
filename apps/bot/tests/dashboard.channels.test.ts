import { EventEmitter } from "node:events";
import { startDashboardServer } from "@dicelette/server";
import * as Djs from "discord.js";
import { expect, it, vi } from "vitest";
import type { EClient } from "../src/client";
// Loaded first to avoid the import cycle between commands and messages.
import "../src/commands";
import { startBotDashboard } from "../src/dashboard";

vi.mock("@dicelette/server", () => ({ startDashboardServer: vi.fn() }));

it("only exposes the channels the bot can view", () => {
	const channel = (id: string, name: string, viewable: boolean) => ({
		id,
		name,
		parentId: "category",
		type: Djs.ChannelType.GuildText,
		viewable,
	});
	const channels = new Djs.Collection([
		["1", channel("1", "general", true)],
		["2", channel("2", "__hidden__", false)],
	]);
	const guilds = {
		cache: new Djs.Collection([["guild", { channels: { cache: channels } }]]),
	};

	startBotDashboard({ guilds } as unknown as EClient, new EventEmitter());

	const deps = vi.mocked(startDashboardServer).mock.calls[0][0];
	expect(deps.botGuilds.get("guild")?.channels).toEqual([
		{ id: "1", name: "general", parent_id: "category", type: Djs.ChannelType.GuildText },
	]);
});
