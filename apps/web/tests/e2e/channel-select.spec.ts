import { expect, test } from "@playwright/test";
import {
	MOCK_GUILD,
	mockAuthMe,
	mockDashboardBootstrap,
	mockGuilds,
} from "./fixtures/api-mocks";

test("les salons sans catégorie sont listés en premier, avec leur nom seul", async ({
	page,
}) => {
	const channel = (id: string, name: string, type: number, parent: string | null) => ({
		id,
		name,
		type,
		// biome-ignore lint/style/useNamingConvention: Discord API name
		parent_id: parent,
	});
	await mockAuthMe(page);
	await mockGuilds(page);
	await mockDashboardBootstrap(page, MOCK_GUILD.id, {
		channels: [
			channel("9", "Salons textuels", 4, null),
			channel("1", "general", 0, "9"),
			channel("2", "libre", 0, null),
		],
	});

	await page.goto(`/dashboard/${MOCK_GUILD.id}`);
	await page.getByRole("combobox", { name: /log/i }).first().click();

	await expect(page.getByRole("option")).toHaveText([
		"#libre",
		"#Salons textuels/general",
	]);
});
