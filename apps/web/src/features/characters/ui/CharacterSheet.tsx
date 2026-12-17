import type { ApiCharacter } from "@dicelette/api";
import { Alert, Box, CircularProgress } from "@mui/material";
import { useI18n } from "@shared";
import CharacterCard from "./CharacterCard";

const loadingBoxSx = { display: "flex", justifyContent: "center", p: 6 } as const;

interface Props {
	char: ApiCharacter | undefined;
	loading: boolean;
	error: string | null;
	shareHref?: string;
}

/** A single sheet, or the reason it can't be shown. */
export default function CharacterSheet({ char, loading, error, shareHref }: Props) {
	const { t } = useI18n();
	if (loading)
		return (
			<Box sx={loadingBoxSx}>
				<CircularProgress />
			</Box>
		);
	if (error) return <Alert severity="error">{error}</Alert>;
	if (!char) return <Alert severity="info">{t("characters.notFound")}</Alert>;
	if (char.unavailable)
		return <Alert severity="warning">{t("characters.unavailable")}</Alert>;
	return <CharacterCard char={char} shareHref={shareHref} />;
}
