import { ExpandLess, ExpandMore } from "@mui/icons-material";
import {
	Box,
	Collapse,
	Drawer,
	List,
	ListItemButton,
	ListItemIcon,
	ListItemText,
} from "@mui/material";
import type { ReactNode } from "react";
import { useState } from "react";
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

/** Sidebar on desktop, drawer on mobile, content on the right. */
export function NavLayout<T extends string>({
	drawerOpen,
	onDrawerClose,
	children,
	...nav
}: Props<T> & { drawerOpen: boolean; onDrawerClose: () => void; children: ReactNode }) {
	return (
		<Box sx={layoutRowSx}>
			<Box component="nav" sx={sidebarBoxSx}>
				<DashboardNav {...nav} />
			</Box>
			<Drawer
				anchor="left"
				open={drawerOpen}
				onClose={onDrawerClose}
				slotProps={{ paper: { sx: drawerPaperSx } }}
			>
				<DashboardNav {...nav} />
			</Drawer>
			<Box sx={contentBoxSx}>{children}</Box>
		</Box>
	);
}
