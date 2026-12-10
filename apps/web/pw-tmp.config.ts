import base from "./playwright.config";
export default {
	...base,
	use: {
		...base.use,
		video: "off",
		screenshot: "off",
		launchOptions: {
			executablePath: "/opt/pw-browsers/chromium",
			args: ["--no-sandbox"],
		},
	},
};
