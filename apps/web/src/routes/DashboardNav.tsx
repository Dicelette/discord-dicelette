import { ArrowBack, ExpandLess, ExpandMore, Menu as MenuIcon } from "@mui/icons-material";
import {
	Box,
	Button,
	Collapse,
	Drawer,
	IconButton,
	List,
	ListItemButton,
	ListItemIcon,
	ListItemText,
} from "@mui/material";
import { useI18n } from "@shared";
import type { ReactNode } from "react";
import { useEffect, useLayoutEffect, useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import type { ActiveTab } from "./hooks/useDashboard";

export interface DashboardNavItem<T extends string = ActiveTab> {
	value: T;
	label: string;
	icon: ReactNode;
}

export interface DashboardNavGroup<T extends string = ActiveTab> {
	id: string;
	/** Without a label, the items are listed directly, without a foldable header. */
	label?: string;
	icon?: ReactNode;
	items: DashboardNavItem<T>[];
}

const groupButtonSx = { borderRadius: 1.5, mb: 0.25 } as const;
const groupIconSx = { minWidth: 36 } as const;
const groupLabelSx = { primary: { sx: { fontWeight: 600 } } } as const;
const subItemSx = { borderRadius: 1.5, mb: 0.25, pl: 5 } as const;
const flatItemSx = { borderRadius: 1.5, mb: 0.25 } as const;
const subItemIconSx = { minWidth: 32 } as const;

interface Props<T extends string> {
	groups: DashboardNavGroup<T>[];
	current: T;
	onSelect: (value: T) => void;
}

export default function DashboardNav<T extends string>({
	groups,
	current,
	onSelect,
}: Props<T>) {
	const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());

	const toggleGroup = (id: string) => {
		setCollapsedGroups((prev) => {
			const next = new Set(prev);
			if (next.has(id)) {
				next.delete(id);
			} else {
				next.add(id);
			}
			return next;
		});
	};

	return (
		<List sx={{ py: 0 }} component="nav">
			{groups.map((group) => {
				const items = (sx: typeof flatItemSx) =>
					group.items.map((item) => (
						<ListItemButton
							key={item.value}
							selected={current === item.value}
							onClick={() => onSelect(item.value)}
							sx={sx}
						>
							<ListItemIcon sx={subItemIconSx}>{item.icon}</ListItemIcon>
							<ListItemText primary={item.label} />
						</ListItemButton>
					));
				if (!group.label) return <Box key={group.id}>{items(flatItemSx)}</Box>;
				const isOpen = !collapsedGroups.has(group.id);
				return (
					<Box key={group.id}>
						<ListItemButton onClick={() => toggleGroup(group.id)} sx={groupButtonSx}>
							<ListItemIcon sx={groupIconSx}>{group.icon}</ListItemIcon>
							<ListItemText primary={group.label} slotProps={groupLabelSx} />
							{isOpen ? <ExpandLess fontSize="small" /> : <ExpandMore fontSize="small" />}
						</ListItemButton>
						<Collapse in={isOpen} timeout="auto">
							<List component="div" disablePadding>
								{items(subItemSx)}
							</List>
						</Collapse>
					</Box>
				);
			})}
		</List>
	);
}

const sidebarBoxSx = {
	display: { xs: "none", md: "block" },
	width: 232,
	flexShrink: 0,
} as const;
const drawerPaperSx = { width: 260, pt: 1 } as const;
const layoutRowSx = {
	display: "flex",
	gap: { md: 4 },
	alignItems: "flex-start",
} as const;
const contentBoxSx = { flex: 1, minWidth: 0 } as const;

export interface MobileNav {
	open: boolean;
	setOpen: (open: boolean) => void;
	setEnabled: (enabled: boolean) => void;
}

/** Sidebar on desktop, drawer opened from the top bar on mobile. */
export function NavLayout<T extends string>({
	children,
	onSelect,
	...nav
}: Props<T> & { children: ReactNode }) {
	const { open: drawerOpen, setOpen, setEnabled } = useOutletContext<MobileNav>();
	const [top, setTop] = useState(0);
	useEffect(() => {
		setEnabled(true);
		return () => {
			setEnabled(false);
			setOpen(false);
		};
	}, [setEnabled, setOpen]);
	useLayoutEffect(() => {
		if (!drawerOpen) return;
		const bottom = document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
		setTop(Math.max(0, bottom));
	}, [drawerOpen]);

	return (
		<Box sx={layoutRowSx}>
			<Box component="nav" sx={sidebarBoxSx}>
				<DashboardNav {...nav} onSelect={onSelect} />
			</Box>
			<Drawer
				anchor="left"
				open={drawerOpen}
				onClose={() => setOpen(false)}
				sx={{ top }}
				slotProps={{
					backdrop: { sx: { top } },
					paper: { sx: { ...drawerPaperSx, top, height: `calc(100% - ${top}px)` } },
				}}
			>
				<DashboardNav
					{...nav}
					onSelect={(value) => {
						setOpen(false);
						onSelect(value);
					}}
				/>
			</Drawer>
			<Box sx={contentBoxSx}>{children}</Box>
		</Box>
	);
}

const menuButtonSx = { display: { xs: "inline-flex", md: "none" } } as const;

export function MobileNavButton({ onClick }: { onClick: () => void }) {
	const { t } = useI18n();
	return (
		<IconButton
			color="inherit"
			onClick={onClick}
			sx={menuButtonSx}
			aria-label={t("dashboard.openNav")}
		>
			<MenuIcon />
		</IconButton>
	);
}

export function BackButton() {
	const { t } = useI18n();
	const navigate = useNavigate();
	return (
		<Button startIcon={<ArrowBack />} onClick={() => navigate("/")} sx={{ mb: 3 }}>
			{t("common.back")}
		</Button>
	);
}
