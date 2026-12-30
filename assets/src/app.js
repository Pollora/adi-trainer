import { Journal } from './screens/journal';
import { Overview } from './screens/overview';

const screens = { overview: Overview, journal: Journal };

export function App( { screen, can } ) {
	const Screen = screens[ screen ] ?? Overview;

	return <Screen can={ can } />;
}
