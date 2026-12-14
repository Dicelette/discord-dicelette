/** biome-ignore-all lint/style/useNamingConvention: Testing with mock data */
import type { ApiImportSources } from "@dicelette/api";
import { expect, type Page, test } from "@playwright/test";
import {
	languages,
	MOCK_CHARACTER,
	MOCK_GUILD,
	mockAuthMe,
	mockAuthNotLoggedIn,
} from "./fixtures/api-mocks";

const { fr } = languages;

const SOURCES: ApiImportSources = {
	attributes: { Chance: 3 },
	guilds: [
		{
			id: MOCK_GUILD.id,
			name: MOCK_GUILD.name,
			icon: null,
			attributes: { Bonus: "2" },
			characters: 1,
			member: true,
		},
		{ id: "99", name: "Vieux serveur", icon: null, characters: 2, member: false },
	],
};

async function openImport(page: Page) {
	await page.addInitScript(() => localStorage.setItem("dicelette-locale", "fr"));
	await page.goto("/playground");
	await page.getByRole("button", { name: fr.playground.import.button }).click();
	await expect(page.getByRole("dialog")).toBeVisible();
}

const statsPage = (page: Page) =>
	page.getByRole("button", { name: new RegExp(fr.playground.sections.statistics) });

test("importe les statistiques d'un personnage du serveur", async ({ page }) => {
	await mockAuthMe(page);
	await page.route("**/api/account/import-sources", (route) =>
		route.fulfill({ json: SOURCES })
	);
	await page.route(`**/api/guilds/${MOCK_GUILD.id}/characters`, (route) =>
		route.fulfill({
			json: [
				{
					...MOCK_CHARACTER,
					stats: [
						{ name: "Force", value: "`18`" },
						{ name: "Total", value: "`Force+2` = 20" },
					],
				},
			],
		})
	);
	await openImport(page);

	await page.getByRole("combobox", { name: fr.playground.import.server }).click();
	await page.getByRole("option", { name: MOCK_GUILD.name }).click();
	await page.getByRole("button", { name: /Aragorn/ }).click();
	await expect(page.getByRole("dialog")).toBeHidden();

	await statsPage(page).click();
	await expect(page.locator('input[value="Force"]')).toBeVisible();
	await expect(page.locator('input[value="20"]')).toBeVisible();
});

test("les serveurs quittés sont masqués par défaut", async ({ page }) => {
	await mockAuthMe(page);
	await page.route("**/api/account/import-sources", (route) =>
		route.fulfill({ json: SOURCES })
	);
	await openImport(page);

	await page.getByRole("combobox", { name: fr.playground.import.server }).click();
	await expect(page.getByRole("option", { name: MOCK_GUILD.name })).toBeVisible();
	await expect(page.getByRole("option", { name: "Vieux serveur" })).toHaveCount(0);
	await page.keyboard.press("Escape");

	await page.getByLabel(fr.playground.import.showLeft.replace("{count}", "1")).check();
	await page.getByRole("combobox", { name: fr.playground.import.server }).click();
	await expect(
		page.getByRole("option", { name: fr.playground.import.leftServers })
	).toBeVisible();
	await expect(page.getByRole("option", { name: "Vieux serveur" })).toBeVisible();
});

test("importe un fichier JSON", async ({ page }) => {
	await mockAuthNotLoggedIn(page);
	await openImport(page);
	await expect(page.getByText(fr.playground.import.login)).toBeVisible();

	await page.locator('input[type="file"]').setInputFiles({
		name: "stats.json",
		mimeType: "application/json",
		buffer: Buffer.from(JSON.stringify({ charName: "Lia", stats: { Agilite: 4 } })),
	});
	await expect(page.getByRole("dialog")).toBeHidden();
	await statsPage(page).click();
	await expect(page.locator('input[value="Agilite"]')).toBeVisible();
});

test("réinitialise uniquement les statistiques", async ({ page }) => {
	await mockAuthNotLoggedIn(page);
	await page.addInitScript(() => localStorage.setItem("dicelette-locale", "fr"));
	await page.goto("/playground");
	await statsPage(page).click();
	await page.getByRole("textbox", { name: fr.template.name }).fill("Force");
	await page.getByRole("textbox", { name: fr.userConfig.attrValue }).fill("3");
	await page.getByRole("textbox", { name: fr.template.name }).press("Enter");
	await expect(page.locator('input[value="Force"]')).toBeVisible();
	await page
		.getByRole("button", { name: fr.playground.config.reset, exact: true })
		.last()
		.click();
	await expect(page.locator('input[value="Force"]')).toBeHidden();
	await expect(page.getByLabel(fr.playground.expression.label)).toHaveValue("1d20+5>=15");
});
