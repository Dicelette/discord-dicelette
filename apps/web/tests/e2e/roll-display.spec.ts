import type { ApiGuildData } from "@dicelette/types";
import { expect, test } from "@playwright/test";
import {
	languages,
	MOCK_GUILD,
	mockAuthMe,
	mockCharactersCount,
	mockDashboardBootstrap,
	mockGuildChannels,
	mockGuildConfig,
	mockGuildRoles,
	mockGuilds,
	mockUserConfig,
} from "./fixtures/api-mocks";

const { fr } = languages;

test("l'aperçu de l'affichage des jets suit les options", async ({ page }) => {
	await mockAuthMe(page);
	await mockGuilds(page);
	await mockUserConfig(page, MOCK_GUILD.id, {
		isAdmin: true,
		userConfig: null,
		isStrictAdmin: false,
	});
	await mockGuildConfig(page);
	await mockGuildChannels(page);
	await mockGuildRoles(page);
	await mockCharactersCount(page, MOCK_GUILD.id, 0);
	await page.addInitScript(() => localStorage.setItem("dicelette-locale", "fr"));
	await mockDashboardBootstrap(page, MOCK_GUILD.id, {
		config: { lang: "fr" } as ApiGuildData,
	});
	await page.goto(`/dashboard/${MOCK_GUILD.id}`);
	await page.getByText(fr.dashboard.tabs.display, { exact: true }).first().click();

	const preview = page.getByText(fr.config.rollDisplay.preview).locator("../..");
	await expect(preview).toContainText("1d20+3");

	await page.getByLabel(fr.config.rollDisplay.hideNotation).check();
	await page
		.getByLabel(fr.config.rollDisplay.labels.failure, { exact: true })
		.fill("Raté");
	await page
		.getByLabel(fr.config.rollDisplay.labels.success, { exact: true })
		.fill("Réussi");
	await expect(preview).not.toContainText("1d20+3");
	await expect(preview).toContainText(/Raté|Réussi|critique/);

	await page.getByLabel(fr.config.rollDisplay.player).click();
	await page
		.getByRole("option", { name: fr.config.rollDisplay.playerChoices.mention })
		.click();
	await expect(preview).not.toContainText(fr.config.rollDisplay.previewCharacter);

	await page.getByRole("button", { name: fr.config.rollDisplay.modeAdvanced }).click();
	const template = page.getByRole("textbox", { name: fr.config.rollDisplay.template });
	await template.fill("{{total}} ← {{notation}}");
	await expect(page.getByText(fr.config.rollDisplay.templateNoAuthor)).toBeVisible();
	await template.fill("{{character}} : {{total}} ← {{notation}}");
	await expect(preview).toContainText("← 3d6+1");
	await expect(preview).toContainText(`${fr.config.rollDisplay.previewCharacter} :`);
});

test("l'ordre des jets multiples et la pity se règlent et se vident", async ({
	page,
}) => {
	const patches: Record<string, unknown>[] = [];
	await mockAuthMe(page);
	await mockGuilds(page);
	await mockUserConfig(page, MOCK_GUILD.id, {
		isAdmin: true,
		userConfig: null,
		isStrictAdmin: false,
	});
	await mockGuildConfig(page);
	await page.route(`**/api/guilds/${MOCK_GUILD.id}/config`, async (route) => {
		patches.push(route.request().postDataJSON());
		await route.fulfill({ json: { ok: true } });
	});
	await mockGuildChannels(page);
	await mockGuildRoles(page);
	await mockCharactersCount(page, MOCK_GUILD.id, 0);
	await page.addInitScript(() => localStorage.setItem("dicelette-locale", "fr"));
	await mockDashboardBootstrap(page, MOCK_GUILD.id, {
		config: { lang: "fr", pity: 3 } as ApiGuildData,
	});
	await page.goto(`/dashboard/${MOCK_GUILD.id}`);
	await page.getByText(fr.dashboard.tabs.display, { exact: true }).first().click();
	await page.getByText(fr.config.sections.diceBehaviour).click();

	const sortPool = page.getByLabel(fr.config.fields.sortPool);
	const save = page.getByRole("button", { name: fr.common.save });
	await sortPool.click();
	await page.getByRole("option", { name: "Ne pas trier" }).click();
	await save.click();
	await expect.poll(() => patches.at(-1)?.sortPool).toBe("none");

	await sortPool.hover();
	await sortPool.locator("..").locator(".MuiAutocomplete-clearIndicator").click();
	await save.click();
	await expect.poll(() => patches.at(-1)?.sortPool).toBeNull();

	await page.getByLabel(fr.config.fields.pity).fill("");
	await save.click();
	await expect.poll(() => patches.at(-1)?.pity).toBeNull();
});
