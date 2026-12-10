import { Container, Stack, Tab, Tabs, Typography } from "@mui/material";
import { useI18n } from "@shared";
import { useSearchParams } from "react-router-dom";
import DataSection from "./DataSection";
import DisplaySection from "./DisplaySection";
import PlayerSection from "./PlayerSection";

const TABS = {
	display: DisplaySection,
	player: PlayerSection,
	data: DataSection,
} as const;

type TabKey = keyof typeof TABS;

/** Account settings, used where no server with the bot applies its own. */
export default function AccountPage() {
	const { t } = useI18n();
	const [params, setParams] = useSearchParams();
	const tab =
		(params.get("tab") as TabKey) in TABS ? (params.get("tab") as TabKey) : "display";
	const Section = TABS[tab];

	return (
		<Container maxWidth="md" className="py-6">
			<Stack spacing={2}>
				<Typography variant="h5">{t("account.title")}</Typography>
				<Tabs
					value={tab}
					onChange={(_, value: TabKey) => setParams({ tab: value }, { replace: true })}
					variant="scrollable"
				>
					{(Object.keys(TABS) as TabKey[]).map((key) => (
						<Tab key={key} value={key} label={t(`account.tabs.${key}`)} />
					))}
				</Tabs>
				<Section />
			</Stack>
		</Container>
	);
}
