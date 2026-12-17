import { accountApi } from "@dicelette/api";
import { ArrowBack } from "@mui/icons-material";
import { Box, Button } from "@mui/material";
import { useI18n } from "@shared";
import { Link, useParams } from "react-router-dom";
import { useCharactersList } from "../../features/characters/hooks/useCharactersList";
import { buildCharShareHref, matchesCharSlug } from "../../features/characters/shareLink";
import CharacterSheet from "../../features/characters/ui/CharacterSheet";
import { useAuth } from "../../providers";

/** One of the user's own sheets, opened from "My data" (also for servers they left). */
export default function AccountCharPage() {
	const { t } = useI18n();
	const { user } = useAuth();
	const { guildId = "", charName: charSlug = "" } = useParams<{
		guildId: string;
		charName: string;
	}>();
	const { characters, loading, error } = useCharactersList(
		guildId,
		accountApi.getCharacters,
		0,
		t("characters.loadError")
	);
	const char = characters.find((c) => matchesCharSlug(c.charName, charSlug));
	const shareHref =
		char && user && !char.isPrivate
			? buildCharShareHref(guildId, user.id, char.charName)
			: undefined;

	return (
		<Box sx={{ maxWidth: "56rem", mx: "auto", px: { xs: 2, sm: 3 }, py: 3 }}>
			<title>{`Dicelette — ${char?.charName?.capitalize() ?? t("characters.title")}`}</title>
			<Button
				component={Link}
				to="/account?tab=data"
				startIcon={<ArrowBack />}
				sx={{ mb: 3 }}
			>
				{t("account.data.back")}
			</Button>
			<CharacterSheet char={char} loading={loading} error={error} shareHref={shareHref} />
		</Box>
	);
}
