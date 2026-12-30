import { Agents } from './screens/agents';
import { Approvals } from './screens/approvals';
import { Dashboard } from './screens/dashboard';
import { Journal } from './screens/journal';
import { Task } from './screens/task';

const screens = {
	dashboard: Dashboard,
	agents: Agents,
	task: Task,
	approvals: Approvals,
	journal: Journal,
};

export function App( { screen, can } ) {
	const Screen = screens[ screen ] ?? Dashboard;

	return <Screen can={ can } />;
}
