import {
	ArrowBack,
	Menu as MenuIcon,
	Palette,
	Person,
	Storage,
} from "@mui/icons-material";
import { Box, Button, IconButton, Typography } from "@mui/material";
import { useI18n } from "@shared";
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useToast } from "../../providers";
import { type DashboardNavGroup, NavLayout } from "../DashboardNav";
import DataSection from "./DataSection";
import DisplaySection from "./DisplaySection";
import PlayerSection from "./PlayerSection";

const SECTIONS = {
	display: { Component: DisplaySection, Icon: Palette },
	player: { Component: PlayerSection, Icon: Person },
	data: { Component: DataSection, Icon: Storage },
} as const;

type SectionKey = keyof typeof SECTIONS;

const isSection = (value: string | null): value is SectionKey =>
	!!value && Object.hasOwn(SECTIONS, value);

/** Account settings, used where no server with the bot applies its own. */
export default function AccountPage() {
	const { t } = useI18n();
	const navigate = useNavigate();
	const [params, setParams] = useSearchParams();
	const { enqueueToast } = useToast();
	const [drawerOpen, setDrawerOpen] = useState(false);
	const [dirty, setDirty] = useState(false);
	const tabParam = params.get("tab");
	const current: SectionKey = isSection(tabParam) ? tabParam : "display";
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
			<Box
				sx={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}
			>
				<Button startIcon={<ArrowBack />} onClick={() => navigate("/")} sx={{ mb: 3 }}>
					{t("common.back")}
				</Button>
				<IconButton
					onClick={() => setDrawerOpen(true)}
					sx={{ display: { xs: "inline-flex", md: "none" }, mb: 3 }}
					aria-label={t("dashboard.openNav")}
				>
					<MenuIcon />
				</IconButton>
			</Box>
			<Typography variant="h5" component="h1" sx={{ mb: 3 }}>
				{t(`account.tabs.${current}`)}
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
