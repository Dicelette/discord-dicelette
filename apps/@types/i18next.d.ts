import type { DocsResources, resources } from "@dicelette/localization";

declare module "i18next" {
	interface CustomTypeOptions {
		readonly resources: {
			translation: (typeof resources)["en"]["translation"] & DocsResources;
		};
		readonly returnNull: false;
	}
}
