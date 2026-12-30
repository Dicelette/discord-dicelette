import type { ApiCharacter } from "@dicelette/api";
import type { ApiAccountData, RollDisplay } from "@dicelette/types";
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
	let saved:
		| { rollDisplay: RollDisplay; sortOrder?: string; sortPool?: string }
		| undefined;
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
	await page.getByLabel(fr.config.fields.sortPool).click();
	await page.getByRole("option", { name: "Ne pas trier" }).click();

	await page.getByRole("button", { name: fr.common.save }).click();
	await expect
		.poll(() => saved)
		.toEqual({
			rollDisplay: { hideNotation: true },
			sortOrder: "sd",
			sortPool: "none",
		});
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

const ACCOUNT_DATA: ApiAccountData = {
	userId: "1",
	account: {},
	guilds: [
		{
			id: "10",
			name: "Taverne",
			icon: null,
			member: true,
			settings: { createLinkTemplate: {} as never, attributes: { force: 3 } },
			criticalCount: { success: 4, failure: 2, criticalSuccess: 1, criticalFailure: 0 },
			characters: [],
		},
		{
			id: "20",
			name: "Ancienne campagne",
			icon: null,
			member: false,
			characters: [
				{
					charName: "Lia",
					isPrivate: true,
					discordLink: "https://discord.com/channels/20/2/3",
					stats: [{ name: "Force", value: "12" }],
					damage: null,
				},
			],
		},
	],
};

test("les données du compte sont listées par serveur, serveurs quittés à part", async ({
	page,
}) => {
	await page.route("**/api/account/data", (route) =>
		route.fulfill({ json: ACCOUNT_DATA })
	);
	await openAccount(page, fr.account.tabs.data);

	await expect(page.getByText(fr.account.data.servers.current)).toBeVisible();
	await expect(page.getByText(fr.account.data.servers.left)).toBeVisible();
	await page.getByText("Ancienne campagne").click();
	await expect(page.getByText("Lia")).toBeVisible();
	await expect(page.getByText(fr.account.data.private)).toBeVisible();
	await page.getByText("Taverne").click();
	await expect(page.getByText("force", { exact: true })).toBeVisible();
});

test("les données du compte se suppriment après confirmation", async ({ page }) => {
	let deleted = false;
	await page.route("**/api/account/data", async (route) => {
		if (route.request().method() === "DELETE") {
			deleted = true;
			await route.fulfill({ json: { ok: true } });
		} else await route.fulfill({ json: { ...ACCOUNT_DATA, guilds: [] } });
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

const LIA: ApiCharacter = {
	charName: "Lia",
	messageId: "3",
	channelId: "2",
	discordLink: "https://discord.com/channels/20/2/3",
	canLink: false,
	isPrivate: true,
	avatar: null,
	stats: [{ name: "Force", value: "12" }],
	damage: [{ name: "Épée", value: "1d8+2" }],
};

test("une fiche s'ouvre depuis les données du compte, même sur un serveur quitté", async ({
	page,
}) => {
	await page.route("**/api/account/data", (route) =>
		route.fulfill({ json: ACCOUNT_DATA })
	);
	await page.route("**/api/account/characters/20", (route) =>
		route.fulfill({ json: [LIA] })
	);
	await openAccount(page, fr.account.tabs.data);

	await page.getByText("Ancienne campagne").click();
	await page.getByRole("link", { name: "Lia" }).click();
	await expect(page).toHaveURL(/\/account\/char\/20\/Lia$/);
	await expect(page.getByText("Force")).toBeVisible();
	await expect(page.getByText("1d8+2")).toBeVisible();

	await page.getByRole("link", { name: fr.account.data.back }).click();
	await expect(page).toHaveURL(/\/account\?tab=data$/);
});

test("une fiche irrécupérable affiche un message d'erreur", async ({ page }) => {
	await page.route("**/api/account/characters/20", (route) =>
		route.fulfill({
			json: [{ ...LIA, stats: null, damage: null, unavailable: true }],
		})
	);
	await mockAuthMe(page);
	await mockGuilds(page);
	await page.addInitScript(() => localStorage.setItem("dicelette-locale", "fr"));
	await page.goto("/account/char/20/Lia");
	await expect(page.getByText(fr.characters.unavailable)).toBeVisible();
});
