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

	await page.getByLabel(fr.config.rollDisplay.advanced).check();
	await page.getByLabel(fr.config.rollDisplay.template).fill("{{total}} ← {{notation}}");
	await expect(preview).toContainText("← 2d6+1");

	await page.getByLabel(fr.config.rollDisplay.player).click();
	await page
		.getByRole("option", { name: fr.config.rollDisplay.playerChoices.mention })
		.click();
	await expect(preview).not.toContainText(fr.config.rollDisplay.previewCharacter);

	await page.getByLabel(fr.config.rollDisplay.advancedHeader).check();
	const header = page.getByLabel(fr.config.rollDisplay.headerTemplate);
	await header.fill("{{comment}}");
	await expect(page.getByText(fr.config.rollDisplay.headerTemplateError)).toBeVisible();
	await header.fill("{{comment}} • {{character}}");
	await expect(preview).toContainText(
		`${fr.config.rollDisplay.previewComment} • ${fr.config.rollDisplay.previewCharacter}`
	);
});
