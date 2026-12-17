import { Palette, Storage, Tune } from "@mui/icons-material";
import { Box, Typography } from "@mui/material";
import { useI18n } from "@shared";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useToast } from "../../providers";
import { type DashboardNavGroup, NavHeader, NavLayout } from "../DashboardNav";
import DataSection from "./DataSection";
import DisplaySection from "./DisplaySection";
import PlayerSection from "./PlayerSection";

const SECTIONS = {
	player: { Component: PlayerSection, Icon: Tune },
	display: { Component: DisplaySection, Icon: Palette },
	data: { Component: DataSection, Icon: Storage },
} as const;

type SectionKey = keyof typeof SECTIONS;

const isSection = (value: string | null): value is SectionKey =>
	!!value && Object.hasOwn(SECTIONS, value);

/** Account settings, used where no server with the bot applies its own. */
export default function AccountPage() {
	const { t } = useI18n();
	const [params, setParams] = useSearchParams();
	const { enqueueToast } = useToast();
	const [drawerOpen, setDrawerOpen] = useState(false);
	const [dirty, setDirty] = useState(false);
	const tabParam = params.get("tab");
	const current: SectionKey = isSection(tabParam) ? tabParam : "player";
	const { Component } = SECTIONS[current];

	const groups: DashboardNavGroup<SectionKey>[] = [
		{
			id: "account",
			items: (Object.keys(SECTIONS) as SectionKey[]).map((key) => {
				const { Icon } = SECTIONS[key];
				return {
					value: key,
					label: t(`account.tabs.${key}`),
					icon: <Icon sx={{ fontSize: 20 }} />,
				};
			}),
		},
	];

	const select = (value: SectionKey) => {
		setDrawerOpen(false);
		if (value === current) return;
		if (dirty) {
			enqueueToast(t("config.unsaved"), "warning");
			return;
		}
		setParams({ tab: value }, { replace: true });
	};

	return (
		<Box sx={{ maxWidth: "72rem", mx: "auto", px: { xs: 2, sm: 3 }, py: 3 }}>
			<NavHeader onOpenNav={() => setDrawerOpen(true)} />
			<Typography variant="h5" component="h1" sx={{ mb: 3 }}>
				{t("account.menu")}
			</Typography>
			<NavLayout
				groups={groups}
				current={current}
				onSelect={select}
				drawerOpen={drawerOpen}
				onDrawerClose={() => setDrawerOpen(false)}
			>
				<Component onDirtyChange={setDirty} />
			</NavLayout>
		</Box>
	);
}
