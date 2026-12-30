import { Agents } from './screens/agents';
import { Dashboard } from './screens/dashboard';
import { Journal } from './screens/journal';

const screens = { dashboard: Dashboard, agents: Agents, journal: Journal };

export function App( { screen, can } ) {
	const Screen = screens[ screen ] ?? Dashboard;

	return <Screen can={ can } />;
}
