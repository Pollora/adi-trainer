import { Button } from '@wordpress/components';
import { __, sprintf } from '@wordpress/i18n';
import { Icon } from './icons';
import { Badge, Panel } from './parts';

const agentSnippet = `use Pollora\\Adi\\Adi;

add_action('init', function (): void {
    Adi::agent('page-summaries')
        ->label('Page summaries')
        ->instructions('Write a short summary of the page you are given.')
        ->uses('namespace/ability-it-may-use')
        ->budget(perRun: 0.50, perMonth: 10);
});`;

/*
 * What to do before agents can work, in order. Each state comes from the server;
 * a step that cannot be done from here says who can, and how.
 */
function steps( { setup, status, list, hasRun, can } ) {
	const unpriced = setup.unpriced.length;

	return [
		{
			id: 'provider',
			icon: 'plug',
			done: setup.connected,
			title: __( 'Connect an AI provider', 'adi-trainer' ),
			text: __(
				'The provider is the company whose AI your agents use. You need an account with it and its key, entered once in WordPress.',
				'adi-trainer'
			),
			link: can.connectorsUrl && {
				url: can.connectorsUrl,
				label: __( 'Open the connectors', 'adi-trainer' ),
			},
		},
		{
			id: 'models',
			icon: 'agent',
			done: setup.models.length > 0,
			title: __( 'Choose the AI models', 'adi-trainer' ),
			text: __(
				'Pick, in the list of your provider, the model agents use. “Everyday” is the one to choose first.',
				'adi-trainer'
			),
			link: {
				url: 'admin.php?page=adi-trainer-settings',
				label: __( 'Choose the models', 'adi-trainer' ),
			},
		},
		{
			id: 'prices',
			icon: 'price',
			done: setup.models.length > 0 && unpriced === 0,
			title: __( 'Enter what each model costs', 'adi-trainer' ),
			text:
				unpriced > 0
					? sprintf(
							/* translators: %s: model names. */
							__(
								'Without a price a model is never used. Missing: %s.',
								'adi-trainer'
							),
							setup.unpriced.join( ', ' )
					  )
					: __(
							'Prices come from the pricing page of your provider. Without them, spending cannot be limited.',
							'adi-trainer'
					  ),
			link: can.manageBudgets && {
				url: 'admin.php?page=adi-trainer-budgets',
				label: __( 'Enter the prices', 'adi-trainer' ),
			},
		},
		{
			id: 'budget',
			icon: 'budget',
			done: status.month.cap_micros !== null,
			title: __( 'Set a monthly budget', 'adi-trainer' ),
			text: __(
				'The most all agents together may spend in a month. It protects you from a surprise on the invoice.',
				'adi-trainer'
			),
			link: can.manageBudgets && {
				url: 'admin.php?page=adi-trainer-budgets',
				label: __( 'Set the budget', 'adi-trainer' ),
			},
		},
		{
			id: 'agent',
			icon: 'agent',
			done: list.some( ( agent ) => agent.valid ),
			title: __( 'Have a first agent', 'adi-trainer' ),
			text: can.authoring
				? __(
						'An agent is an assistant with one job, and only the rights that job needs. Create it here, or have a developer declare it in code.',
						'adi-trainer'
				  )
				: __(
						'An agent is an assistant with one job, and only the rights that job needs. On this site a developer declares it in code.',
						'adi-trainer'
				  ),
			link: can.authoring && can.manageAgents && {
				url: 'admin.php?page=adi-trainer-agents#/new',
				label: __( 'Create an agent', 'adi-trainer' ),
			},
			snippet: agentSnippet,
		},
		{
			id: 'task',
			icon: 'task',
			done: hasRun,
			title: __( 'Give a first task', 'adi-trainer' ),
			text: __(
				'Start with “try without changing anything”: the agent proposes, you read, nothing is written.',
				'adi-trainer'
			),
			link: can.runTasks && {
				url: 'admin.php?page=adi-trainer-task',
				label: __( 'Give a task', 'adi-trainer' ),
			},
		},
	];
}

export function Setup( props ) {
	const all = steps( props );
	const left = all.filter( ( step ) => ! step.done );

	if ( left.length === 0 ) {
		return null;
	}

	const done = all.length - left.length;

	return (
		<Panel
			title={ __( 'Getting started', 'adi-trainer' ) }
			intro={ sprintf(
				/* translators: 1: steps done, 2: all the steps. */
				__(
					'%1$d of %2$d steps done. Follow them in order: each one needs the one before.',
					'adi-trainer'
				),
				done,
				all.length
			) }
		>
			<ol className="adit-steps">
				{ all.map( ( step, index ) => {
					const next = step.id === left[ 0 ].id;

					return (
						<li
							key={ step.id }
							className={ `adit-step${
								step.done ? ' adit-step--done' : ''
							}${ next ? ' adit-step--next' : '' }` }
						>
							<span className="adit-step__icon">
								<Icon name={ step.done ? 'check' : step.icon } />
							</span>
							<div>
								<h3>
									{ `${ index + 1 }. ${ step.title }` }
									{ step.done && (
										<Badge tone="ok">
											{ __( 'Done', 'adi-trainer' ) }
										</Badge>
									) }
									{ next && (
										<Badge tone="accent">
											{ __( 'Next step', 'adi-trainer' ) }
										</Badge>
									) }
								</h3>
								{ ! step.done && <p>{ step.text }</p> }
								{ ! step.done && step.snippet && (
									<details>
										<summary>
											{ __( 'For your developer', 'adi-trainer' ) }
										</summary>
										<pre>{ step.snippet }</pre>
									</details>
								) }
								{ ! step.done && step.link && (
									<Button
										variant={ next ? 'primary' : 'secondary' }
										href={ step.link.url }
									>
										{ step.link.label }
									</Button>
								) }
							</div>
						</li>
					);
				} ) }
			</ol>
		</Panel>
	);
}
