import type { RollDisplay } from "@dicelette/types";
import { expect, type Page, test } from "@playwright/test";
import { languages, mockAuthMe, mockGuilds } from "./fixtures/api-mocks";

const { fr } = languages;

async function openAccount(page: Page, tab?: string) {
	await mockAuthMe(page);
	await mockGuilds(page);
	await page.addInitScript(() => localStorage.setItem("dicelette-locale", "fr"));
	await page.goto("/");
	await page.locator("header .MuiAvatar-root").click();
	await page.getByRole("menuitem", { name: fr.account.menu }).click();
	await expect(
		page.getByRole("heading", { name: fr.account.menu, level: 1 })
	).toBeVisible();
	if (tab) {
		const button = page.locator("nav").getByRole("button", { name: tab });
		await button.click();
		await expect(button).toHaveClass(/Mui-selected/);
	}
}

test("l'affichage personnel s'ouvre depuis le menu du compte et s'enregistre", async ({
	page,
}) => {
	let saved: { rollDisplay: RollDisplay; sortOrder?: string } | undefined;
	await page.route("**/api/auth/display", async (route) => {
		if (route.request().method() === "PUT") {
			saved = route.request().postDataJSON();
			await route.fulfill({ json: saved });
		} else await route.fulfill({ json: { rollDisplay: {} } });
	});
	await openAccount(page, fr.account.tabs.display);

	const preview = page.getByText(fr.config.rollDisplay.preview).locator("../..");
	await expect(preview).toContainText("1d20+3");
	await page.getByLabel(fr.config.rollDisplay.hideNotation).check();
	await expect(preview).not.toContainText("1d20+3");

	await page.getByLabel(fr.config.fields.sortOrder).click();
	await page.getByRole("option", { name: "Décroissant" }).click();

	await page.getByRole("button", { name: fr.common.save }).click();
	await expect
		.poll(() => saved)
		.toEqual({ rollDisplay: { hideNotation: true }, sortOrder: "sd" });
});

test("les paramètres joueur du compte s'enregistrent", async ({ page }) => {
	const patches: Record<string, unknown>[] = [];
	await page.route("**/api/account", async (route) => {
		if (route.request().method() === "PATCH") {
			patches.push(route.request().postDataJSON());
			await route.fulfill({ json: { settings: {} } });
		} else await route.fulfill({ json: { settings: { customFormula: "$" } } });
	});
	await openAccount(page);

	await expect(page.getByLabel(fr.userConfig.customFormula.label)).toHaveValue("$");
	await expect(page.getByText(fr.userConfig.sections.attributes)).toBeVisible();
	await expect(page.getByText(fr.userConfig.sections.template)).toHaveCount(0);
	await expect(page.getByLabel(fr.config.fields.sortOrder)).toHaveCount(0);
	await expect(page.getByText(fr.userConfig.serverOnly)).toBeVisible();

	await page.getByLabel(fr.userConfig.customFormula.label).fill("$*2");
	await page.getByLabel(fr.userConfig.sendDmWhenGmRoll.label).check();
	await page.getByRole("button", { name: fr.common.save }).click();
	await expect
		.poll(() => patches[0])
		.toMatchObject({ customFormula: "$*2", sendDmWhenGmRoll: true });
});

test("les données du compte se suppriment après confirmation", async ({ page }) => {
	let deleted = false;
	await page.route("**/api/account/data", async (route) => {
		if (route.request().method() === "DELETE") deleted = true;
		await route.fulfill({ json: { ok: true } });
	});
	await openAccount(page, fr.account.tabs.data);

	await page.getByRole("button", { name: fr.account.data.delete }).click();
	await expect(page.getByText(fr.account.data.confirmTitle)).toBeVisible();
	expect(deleted).toBe(false);
	await page
		.getByRole("dialog")
		.getByRole("button", { name: fr.account.data.delete })
		.click();
	await expect(page.getByText(fr.account.data.deleted)).toBeVisible();
	expect(deleted).toBe(true);
});
