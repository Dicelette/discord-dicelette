import type { ApiGuildData } from "@dicelette/types";
import { expect, test } from "@playwright/test";
import {
	languages,
	MOCK_GUILD,
	mockAuthMe,
	mockCharactersCount,
	mockDashboardBootstrap,
	mockGuilds,
	mockUserConfig,
} from "./fixtures/api-mocks";

const { fr } = languages;

test("la page Personnel s'enregistre avec la barre commune", async ({ page }) => {
	await mockAuthMe(page);
	await mockGuilds(page);
	await mockUserConfig(page, MOCK_GUILD.id, {
		isAdmin: true,
		userConfig: null,
		isStrictAdmin: false,
	});
	await mockCharactersCount(page, MOCK_GUILD.id, 0);
	await page.addInitScript(() => localStorage.setItem("dicelette-locale", "fr"));
	await mockDashboardBootstrap(page, MOCK_GUILD.id, {
		config: { lang: "fr" } as ApiGuildData,
	});
	const patches: unknown[] = [];
	await page.route(`**/api/guilds/${MOCK_GUILD.id}/user-config`, (route) => {
		if (route.request().method() !== "PATCH") return route.fallback();
		patches.push(route.request().postDataJSON());
		return route.fulfill({ status: 204 });
	});

	await page.goto(`/dashboard/${MOCK_GUILD.id}`);
	await page.getByText(fr.dashboard.tabs.user, { exact: true }).first().click();
	await expect(page.getByText(fr.userConfig.sections.attributes)).toBeVisible();
	await expect(page.getByText(fr.config.unsaved)).toHaveCount(0);
	await expect(page.getByLabel(fr.userConfig.sendDmWhenGmRoll.label)).toHaveCount(0);

	await page
		.getByLabel(fr.userConfig.customFormula.label)
		.filter({ visible: true })
		.fill("$*2");
	await expect(page.getByText(fr.config.unsaved)).toBeVisible();
	await page.getByRole("button", { name: fr.common.save }).click();

	await expect(page.getByText(fr.config.unsaved)).toHaveCount(0);
	expect(patches).toHaveLength(1);
	expect(patches[0]).toMatchObject({ customFormula: "$*2" });
	expect(patches[0]).not.toHaveProperty("sendDmWhenGmRoll");
});
