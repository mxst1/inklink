import { useAuth } from "./src/lib/AuthProvider";
import Dashboard from "./app/dashboard";
import Landing from "./app/landing";

export default function App() {
	const { user } = useAuth();
	return user ? <Dashboard /> : <Landing />;
}
