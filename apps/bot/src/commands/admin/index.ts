import { configuration } from "./configuration";
import { exportData } from "./export";
import { bulkAdd } from "./import";
export const ADMIN = [configuration, bulkAdd, exportData];
