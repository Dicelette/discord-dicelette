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

test("aucune modification non enregistrée à l'ouverture d'un serveur sans fils", async ({
	page,
}) => {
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
		config: { lang: "fr", disableThread: true } as ApiGuildData,
	});
	await page.goto(`/dashboard/${MOCK_GUILD.id}`);
	await page.getByText(fr.dashboard.tabs.display, { exact: true }).first().click();
	await expect(page.getByText(fr.config.rollDisplay.preview)).toBeVisible();
	await expect(page.getByText(fr.config.unsaved)).toHaveCount(0);
});
