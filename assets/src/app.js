import { __ } from '@wordpress/i18n';
import { Icon } from './icons';
import { Agents } from './screens/agents';
import { Approvals } from './screens/approvals';
import { Budgets } from './screens/budgets';
import { Dashboard } from './screens/dashboard';
import { Evaluations } from './screens/evaluations';
import { Journal } from './screens/journal';
import { Missions } from './screens/missions';
import { Settings } from './screens/settings';
import { Task } from './screens/task';
import { Usage } from './screens/usage';

const screens = {
	dashboard: Dashboard,
	agents: Agents,
	task: Task,
	missions: Missions,
	approvals: Approvals,
	journal: Journal,
	usage: Usage,
	evaluations: Evaluations,
	budgets: Budgets,
	settings: Settings,
};

/* What each screen is for, in the words of who uses it. */
const purposes = () => ( {
	dashboard: __(
		'Where your agents stand today, and what waits for you.',
		'adi-trainer'
	),
	agents: __(
		'Your agents are assistants with one job each. See what they may do and how they are doing.',
		'adi-trainer'
	),
	task: __(
		'Ask an agent to do something. It works in the background, within its rights and its budget.',
		'adi-trainer'
	),
	missions: __(
		'A mission is a job several agents do one after the other. Follow each step, and decide where it asks you.',
		'adi-trainer'
	),
	approvals: __(
		'Nothing sensitive happens without you: read what an agent wants to change, then decide.',
		'adi-trainer'
	),
	journal: __(
		'Everything your agents did, what it cost, and how to undo it.',
		'adi-trainer'
	),
	usage: __(
		'What your agents did and cost, month by month, to report it or take it elsewhere.',
		'adi-trainer'
	),
	evaluations: __(
		'Are your agents using the right AI model? What their work shows, and what to try.',
		'adi-trainer'
	),
	budgets: __(
		'Choose how much may be spent. Once a limit is reached, agents stop.',
		'adi-trainer'
	),
	settings: __(
		'Choose the AI models, where your data may go and what is kept. A new model or provider applies from the next run.',
		'adi-trainer'
	),
} );

export function App( { screen, can } ) {
	const name = screens[ screen ] ? screen : 'dashboard';
	const Screen = screens[ name ];
	const pages = can.pages ?? [];

	return (
		<>
			<header className="adit-header">
				<div className="adit-brand">
					<span className="adit-brand__mark">
						<Icon name="agent" size={ 22 } />
					</span>
					<span className="adit-brand__name">AdiTrainer</span>
					<span className="adit-brand__by">by Pollora</span>
				</div>
				<nav
					className="adit-nav"
					aria-label={ __( 'AdiTrainer screens', 'adi-trainer' ) }
				>
					{ pages.map( ( page ) => (
						<a
							key={ page.screen }
							href={ page.url }
							aria-current={ page.screen === name ? 'page' : undefined }
						>
							<Icon name={ page.screen } size={ 17 } />
							{ page.title }
						</a>
					) ) }
				</nav>
			</header>
			<div className="adit-title">
				<h1>{ pages.find( ( page ) => page.screen === name )?.title }</h1>
				<p>{ purposes()[ name ] }</p>
			</div>
			<Screen can={ can } />
		</>
	);
}
