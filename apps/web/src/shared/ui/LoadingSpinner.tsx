import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";

export default function LoadingSpinner({ inline = false }: { inline?: boolean }) {
	if (inline)
		return (
			<Box
				sx={{ display: "flex", justifyContent: "center", alignSelf: "stretch", py: 6 }}
			>
				<CircularProgress />
			</Box>
		);
	return (
		<Box className="min-h-screen flex items-center justify-center">
			<CircularProgress size={48} />
		</Box>
	);
}
