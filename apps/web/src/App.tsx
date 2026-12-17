import { LoadingSpinner } from "@shared";
import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./providers";
import {
	AccountCharPage,
	AccountPage,
	AppLayout,
	CharDetailPage,
	CharPage,
	Dashboard,
	KarmaLeaderboardPage,
	KarmaPage,
	Login,
	LoginError,
	Playground,
	Servers,
} from "./routes";

function App() {
	const { user, loading } = useAuth();

	if (window.location.hostname.startsWith("playground.")) return <Playground />;

	if (loading) return <LoadingSpinner />;

	return (
		<Routes>
			<Route path="/login" element={!user ? <Login /> : <Navigate to="/" />} />
			<Route path="/login/error" element={<LoginError />} />
			<Route path="/playground" element={<Playground />} />
			<Route path="/char/:guildId/:userId" element={<CharPage />} />
			<Route path="/char/:guildId/:userId/:charName" element={<CharDetailPage />} />
			<Route path="/karma/:guildId/leaderboard" element={<KarmaLeaderboardPage />} />
			<Route path="/karma/:guildId/:userId" element={<KarmaPage />} />
			<Route path="/" element={user ? <AppLayout /> : <Navigate to="/login" />}>
				<Route index element={<Servers />} />
				<Route path="dashboard/:guildId" element={<Dashboard />} />
				<Route path="account" element={<AccountPage />} />
				<Route path="account/char/:guildId/:charName" element={<AccountCharPage />} />
				<Route path="display" element={<Navigate to="/account?tab=display" replace />} />
			</Route>
		</Routes>
	);
}

export default App;
