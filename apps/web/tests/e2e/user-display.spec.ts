import type { RollDisplay } from "@dicelette/types";
import { expect, test } from "@playwright/test";
import { languages, mockAuthMe, mockGuilds } from "./fixtures/api-mocks";

const { fr } = languages;

test("l'affichage personnel s'ouvre depuis le menu du compte et s'enregistre", async ({
	page,
}) => {
	await mockAuthMe(page);
	await mockGuilds(page);
	let saved: RollDisplay | undefined;
	await page.route("**/api/auth/display", async (route) => {
		if (route.request().method() === "PUT") {
			saved = route.request().postDataJSON().rollDisplay;
			await route.fulfill({ json: { rollDisplay: saved } });
		} else await route.fulfill({ json: { rollDisplay: {} } });
	});
	await page.addInitScript(() => localStorage.setItem("dicelette-locale", "fr"));
	await page.goto("/");

	await page.locator("header .MuiAvatar-root").click();
	await page.getByRole("menuitem", { name: fr.userDisplay.menu }).click();
	await expect(page.getByText(fr.userDisplay.title)).toBeVisible();

	const preview = page.getByText(fr.config.rollDisplay.preview).locator("../..");
	await expect(preview).toContainText("1d20+3");
	await page.getByLabel(fr.config.rollDisplay.hideNotation).check();
	await expect(preview).not.toContainText("1d20+3");

	await page.getByRole("button", { name: fr.common.save }).click();
	await expect.poll(() => saved).toEqual({ hideNotation: true });
});
