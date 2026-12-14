import {
	type ApiCharacter,
	type ApiImportSources,
	accountApi,
	charactersApi,
} from "@dicelette/api";
import { Person, Tune, UploadFile } from "@mui/icons-material";
import {
	Alert,
	Avatar,
	Box,
	Button,
	Checkbox,
	CircularProgress,
	Dialog,
	DialogActions,
	DialogContent,
	DialogTitle,
	FormControlLabel,
	List,
	ListItemAvatar,
	ListItemButton,
	ListItemText,
	ListSubheader,
	MenuItem,
	TextField,
	Typography,
} from "@mui/material";
import { guildIconUrl, useI18n } from "@shared";
import { type ChangeEvent, useEffect, useState } from "react";
import { useAuth } from "../../providers";
import { LOGIN_URL } from "./constants";
import { statsFromFields, statsFromJson } from "./utils";

const ACCOUNT = "@account";

export type ImportedStats = { stats: Record<string, string>; charName?: string };

type Props = {
	open: boolean;
	onClose: () => void;
	onImport: (data: ImportedStats, replace: boolean) => void;
};

type Choice = {
	label: string;
	secondary: string;
	data?: ImportedStats;
	avatar?: string | null;
};

function attributesRecord(attributes?: Record<string, number | string>) {
	return Object.fromEntries(
		Object.entries(attributes ?? {}).map(([k, v]) => [k, String(v)])
	);
}

export default function ImportDialog({ open, onClose, onImport }: Props) {
	const { t } = useI18n();
	const { user } = useAuth();
	const [sources, setSources] = useState<ApiImportSources | null>(null);
	const [server, setServer] = useState("");
	const [characters, setCharacters] = useState<ApiCharacter[] | null>(null);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [replace, setReplace] = useState(true);
	const [showLeft, setShowLeft] = useState(false);

	useEffect(() => {
		if (!open || !user) return;
		setLoading(true);
		accountApi
			.importSources()
			.then((res) => setSources(res.data))
			.catch(() => setError(t("playground.import.loadError")))
			.finally(() => setLoading(false));
	}, [open, user, t]);

	const guild = sources?.guilds.find((g) => g.id === server);

	useEffect(() => {
		setCharacters(null);
		if (!guild?.characters) return;
		setLoading(true);
		charactersApi
			.getCharacters(guild.id)
			.then((res) => setCharacters(res.data))
			.catch(() => setError(t("playground.import.loadError")))
			.finally(() => setLoading(false));
	}, [guild, t]);

	const close = () => {
		setError(null);
		onClose();
	};
	const apply = (data: ImportedStats) => {
		onImport(data, replace);
		close();
	};

	const handleFile = (event: ChangeEvent<HTMLInputElement>) => {
		const file = event.target.files?.[0];
		event.target.value = "";
		if (!file) return;
		file
			.text()
			.then((text) => {
				const data = statsFromJson(JSON.parse(text));
				if (!Object.keys(data.stats).length) throw new Error();
				apply(data);
			})
			.catch(() => setError(t("playground.import.jsonInvalid")));
	};

	const attributes = server === ACCOUNT ? sources?.attributes : guild?.attributes;
	const choices: Choice[] = [];
	if (attributes) {
		const count = Object.keys(attributes).length;
		choices.push({
			label: t("playground.import.attributes", { count }),
			secondary: Object.keys(attributes).join(", "),
			data: { stats: attributesRecord(attributes) },
		});
	}
	for (const char of characters ?? []) {
		const stats = statsFromFields(char.stats);
		const count = Object.keys(stats).length;
		choices.push({
			label: char.charName ?? t("characters.unnamed"),
			secondary: count
				? t("playground.import.characterStats", { count })
				: t("playground.import.noStats"),
			data: count ? { stats, charName: char.charName ?? undefined } : undefined,
			avatar: char.avatar,
		});
	}

	const current = sources?.guilds.filter((g) => g.member) ?? [];
	const left = sources?.guilds.filter((g) => !g.member) ?? [];
	const servers = [
		...(sources?.attributes
			? [{ id: ACCOUNT, name: t("playground.import.account") }]
			: []),
		...current,
	];
	const leftVisible = showLeft || !servers.length;

	const toggleLeft = (checked: boolean) => {
		setShowLeft(checked);
		if (!checked && left.some((g) => g.id === server)) setServer("");
	};

	const serverItem = (g: (typeof servers)[number]) => (
		<MenuItem key={g.id} value={g.id}>
			<Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
				<Avatar
					src={"icon" in g ? (guildIconUrl(g.id, g.icon) ?? undefined) : undefined}
					sx={{ width: 24, height: 24, fontSize: 12 }}
				>
					{g.id === ACCOUNT ? <Person fontSize="small" /> : g.name[0]}
				</Avatar>
				{g.name}
			</Box>
		</MenuItem>
	);

	return (
		<Dialog open={open} onClose={close} maxWidth="sm" fullWidth>
			<DialogTitle>{t("playground.import.title")}</DialogTitle>
			<DialogContent sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
				{error && (
					<Alert severity="error" onClose={() => setError(null)}>
						{error}
					</Alert>
				)}
				{!user ? (
					<Alert
						severity="info"
						action={
							<Button color="inherit" size="small" href={LOGIN_URL}>
								{t("playground.import.loginButton")}
							</Button>
						}
					>
						{t("playground.import.login")}
					</Alert>
				) : sources && !servers.length && !left.length ? (
					<Alert severity="info">{t("playground.import.noData")}</Alert>
				) : (
					sources && (
						<>
							<TextField
								select
								label={t("playground.import.server")}
								value={server}
								onChange={(e) => setServer(e.target.value)}
								size="small"
								sx={{ mt: 1 }}
							>
								{servers.map(serverItem)}
								{leftVisible && left.length > 0 && (
									<ListSubheader>{t("playground.import.leftServers")}</ListSubheader>
								)}
								{leftVisible && left.map(serverItem)}
							</TextField>
							{servers.length > 0 && left.length > 0 && (
								<FormControlLabel
									control={
										<Checkbox
											size="small"
											checked={showLeft}
											onChange={(e) => toggleLeft(e.target.checked)}
										/>
									}
									label={t("playground.import.showLeft", { count: left.length })}
								/>
							)}
						</>
					)
				)}
				{loading && <CircularProgress size={24} sx={{ alignSelf: "center" }} />}
				{server && !loading && choices.length > 0 && (
					<List dense disablePadding>
						{choices.map((c) => (
							<ListItemButton
								key={`${c.label}-${c.secondary}`}
								disabled={!c.data}
								onClick={() => c.data && apply(c.data)}
							>
								<ListItemAvatar>
									<Avatar src={c.avatar ?? undefined}>
										{c.avatar === undefined ? <Tune /> : <Person />}
									</Avatar>
								</ListItemAvatar>
								<ListItemText
									primary={c.label}
									secondary={c.secondary}
									slotProps={{ secondary: { noWrap: true } }}
								/>
							</ListItemButton>
						))}
					</List>
				)}
				<Box>
					<Button variant="outlined" component="label" startIcon={<UploadFile />}>
						{t("playground.import.json")}
						<input
							hidden
							type="file"
							accept=".json,application/json"
							onChange={handleFile}
						/>
					</Button>
					<Typography
						variant="caption"
						component="p"
						sx={{ color: "text.secondary", mt: 0.5 }}
					>
						{t("playground.import.jsonHelper")}
					</Typography>
				</Box>
				<FormControlLabel
					control={
						<Checkbox checked={replace} onChange={(e) => setReplace(e.target.checked)} />
					}
					label={t("playground.import.replace")}
				/>
			</DialogContent>
			<DialogActions>
				<Button onClick={close}>{t("common.cancel")}</Button>
			</DialogActions>
		</Dialog>
	);
}
