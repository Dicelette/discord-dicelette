import type { DocsResources } from "../../packages/localization/src/docs";
import type { resources } from "../../packages/localization/src/types";

declare module "i18next" {
	interface CustomTypeOptions {
		readonly resources: {
			translation: (typeof resources)["en"]["translation"] & DocsResources;
		};
		readonly returnNull: false;
	}
}
