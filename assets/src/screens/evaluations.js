import { __, _n, sprintf } from '@wordpress/i18n';
import { useRead } from '../api';
import { duration, evaluationGroups, money, percent } from '../format';
import { levels } from '../labels';
import { Answered, Badge, Empty, Meter, Panel } from '../parts';

const snippet = `Adi::evaluation( 'your-agent' )->case(
    'a first example',
    [ 'post' => 12 ],
    [ Expectation::length( 20, 125 ) ]
);`;

/* What a suggestion says, with the figures it rests on. */
function sentence( suggestion, days ) {
	const { type, label, count, of, to, model } = suggestion;
	const level = to ? levels()[ to ]?.[ 0 ] ?? to : '';

	switch ( type ) {
		case 'try_smaller_tier':
			return sprintf(
				/* translators: 1: agent, 2: changes approved, 3: changes decided, 4: days, 5: model level. */
				__(
					'%1$s: %2$d of its %3$d changes were approved as proposed over %4$d days. The “%5$s” level may be enough, and cost less.',
					'adi-trainer'
				),
				label,
				of,
				count,
				days,
				level
			);
		case 'holds_up':
			return sprintf(
				/* translators: 1: agent, 2: changes approved, 3: changes decided, 4: days. */
				__(
					'%1$s: %2$d of its %3$d changes were approved as proposed over %4$d days. Its level holds up.',
					'adi-trainer'
				),
				label,
				of,
				count,
				days
			);
		case 'try_larger_tier':
			return sprintf(
				/* translators: 1: agent, 2: changes approved, 3: changes decided, 4: days, 5: model level. */
				__(
					'%1$s: only %2$d of its %3$d changes were approved as proposed over %4$d days. The “%5$s” level may do better.',
					'adi-trainer'
				),
				label,
				of,
				count,
				days,
				level
			);
		default:
			return sprintf(
				/* translators: 1: agent, 2: failed calls, 3: calls, 4: model, 5: days. */
				__(
					'%1$s: %2$d of %3$d calls to %4$s failed over %5$d days.',
					'adi-trainer'
				),
				label,
				of,
				count,
				model,
				days
			);
	}
}

function Suggestions( { data, can } ) {
	const waiting = data.agents.filter(
		( agent ) =>
			agent.decisions < data.needed &&
			! data.suggestions.some( ( one ) => one.agent === agent.agent )
	);
	const settings = can.pages?.find( ( page ) => page.screen === 'settings' );

	return (
		<Panel
			title={ __( 'Suggestions', 'adi-trainer' ) }
			intro={ __(
				'Drawn from what you approved and refused. AdiTrainer never changes a model on its own.',
				'adi-trainer'
			) }
		>
			{ data.suggestions.length > 0 && (
				<ul className="adit-suggestions">
					{ data.suggestions.map( ( suggestion ) => (
						<li
							key={ `${ suggestion.agent }-${ suggestion.type }-${ suggestion.model }` }
						>
							<Badge
								tone={
									[ 'try_smaller_tier', 'holds_up' ].includes(
										suggestion.type
									)
										? 'ok'
										: 'warn'
								}
							>
								{ suggestion.type === 'fails_often'
									? __( 'To check', 'adi-trainer' )
									: __( 'Level', 'adi-trainer' ) }
							</Badge>
							<p>{ sentence( suggestion, data.days ) }</p>
						</li>
					) ) }
				</ul>
			) }
			{ data.suggestions.length > 0 && (
				<p className="adit-hint">
					{ __(
						'The level of an agent written in code is changed by a developer. That of an agent created here, on the Agents screen.',
						'adi-trainer'
					) }{ ' ' }
					{ settings && (
						<a href={ settings.url }>
							{ __( 'Which models each level uses', 'adi-trainer' ) }
						</a>
					) }
				</p>
			) }
			{ data.suggestions.length === 0 && waiting.length === 0 && (
				<p>
					{ __(
						'Nothing to suggest: what your agents do is neither nearly always approved nor often refused.',
						'adi-trainer'
					) }
				</p>
			) }
			{ waiting.length > 0 && (
				<>
					<p className="adit-hint">
						{ sprintf(
							/* translators: %d: a number of decisions. */
							__(
								'A suggestion needs %d changes you decided on. Where each agent stands:',
								'adi-trainer'
							),
							data.needed
						) }
					</p>
					<ul className="adit-progress">
						{ waiting.map( ( agent ) => (
							<li key={ agent.agent }>
								<span>{ agent.label }</span>
								<Meter
									share={ agent.decisions / data.needed }
									label={ agent.label }
									progress
								/>
								<span>
									{ sprintf(
										/* translators: 1: decisions so far, 2: decisions needed. */
										__( '%1$d of %2$d', 'adi-trainer' ),
										agent.decisions,
										data.needed
									) }
								</span>
							</li>
						) ) }
					</ul>
				</>
			) }
		</Panel>
	);
}

function Figures( { data } ) {
	const rows = data.agents.flatMap( ( agent ) =>
		agent.models.map( ( model ) => ( { ...model, label: agent.label } ) )
	);

	return (
		<Panel
			title={ __( 'How each model did', 'adi-trainer' ) }
			intro={ sprintf(
				/* translators: %d: a number of days. */
				__(
					'On the real work of the last %d days. Simulations are left out.',
					'adi-trainer'
				),
				data.days
			) }
		>
			{ rows.length === 0 ? (
				<p>
					{ __(
						'No work yet: figures appear once an agent has run.',
						'adi-trainer'
					) }
				</p>
			) : (
				<div className="adit-scroll">
					<table className="adit-table">
						<thead>
							<tr>
								<th>{ __( 'Agent', 'adi-trainer' ) }</th>
								<th>{ __( 'Model', 'adi-trainer' ) }</th>
								<th>{ __( 'Jobs', 'adi-trainer' ) }</th>
								<th>{ __( 'Approved as proposed', 'adi-trainer' ) }</th>
								<th>{ __( 'Failed calls', 'adi-trainer' ) }</th>
								<th>{ __( 'Cost per job', 'adi-trainer' ) }</th>
								<th>{ __( 'Time per job', 'adi-trainer' ) }</th>
							</tr>
						</thead>
						<tbody>
							{ rows.map( ( row ) => (
								<tr key={ `${ row.label }-${ row.model }` }>
									<td>{ row.label }</td>
									<td>
										<code>{ row.model }</code>
									</td>
									<td>{ row.runs }</td>
									<td>
										{ row.decisions === 0
											? '—'
											: sprintf(
													/* translators: 1: percentage, 2: changes approved, 3: changes decided. */
													__( '%1$d%% (%2$d of %3$d)', 'adi-trainer' ),
													percent( row.approved, row.decisions ),
													row.approved,
													row.decisions
											  ) }
									</td>
									<td>
										{ sprintf(
											/* translators: 1: failed calls, 2: calls. */
											__( '%1$d of %2$d', 'adi-trainer' ),
											row.failed_calls,
											row.calls
										) }
									</td>
									<td>
										{ row.average_cost_micros === null
											? '—'
											: money( row.average_cost_micros ) }
									</td>
									<td>{ duration( row.average_seconds ) }</td>
								</tr>
							) ) }
						</tbody>
					</table>
				</div>
			) }
		</Panel>
	);
}

function Dataset( { group } ) {
	const command = `wp adi eval ${ group.agent }${
		group.dataset === 'default' ? '' : ` --dataset=${ group.dataset }`
	} --user=<you>`;

	return (
		<div className="adit-evaluation">
			<h3>
				{ group.label }
				<span>
					{ sprintf(
						/* translators: 1: name of a set of examples, 2: number of examples. */
						_n(
							'%1$s — %2$d example',
							'%1$s — %2$d examples',
							group.cases,
							'adi-trainer'
						),
						group.dataset,
						group.cases
					) }
				</span>
			</h3>
			{ group.reports.length === 0 ? (
				<p>
					{ __( 'Not measured yet. A developer runs:', 'adi-trainer' ) }{ ' ' }
					<code>{ command }</code>
				</p>
			) : (
				<div className="adit-scroll">
					<table className="adit-table">
						<thead>
							<tr>
								<th>{ __( 'Model', 'adi-trainer' ) }</th>
								<th>{ __( 'Score', 'adi-trainer' ) }</th>
								<th>{ __( 'Examples passed', 'adi-trainer' ) }</th>
								<th>{ __( 'Cost', 'adi-trainer' ) }</th>
								<th>{ __( 'Time', 'adi-trainer' ) }</th>
								<th>{ __( 'Measured', 'adi-trainer' ) }</th>
							</tr>
						</thead>
						<tbody>
							{ group.reports.map( ( report ) => (
								<tr key={ report.model }>
									<td>
										<code>{ report.model }</code>
										{ report.stopped && (
											<span className="adit-note">
												{ sprintf(
													/* translators: 1: examples not run, 2: why. */
													__( '%1$d not run: %2$s', 'adi-trainer' ),
													report.cases - report.ran,
													report.stopped
												) }
											</span>
										) }
									</td>
									<td>
										<strong>{ percent( report.score, 1 ) }%</strong>
										<Meter
											share={ report.score }
											near={ report.score < 0.8 }
											label={ report.model }
											progress
										/>
									</td>
									<td>
										{ sprintf(
											/* translators: 1: examples passed, 2: examples run. */
											__( '%1$d of %2$d', 'adi-trainer' ),
											report.passed,
											report.ran
										) }
									</td>
									<td>{ money( report.cost_micros ) }</td>
									<td>{ duration( report.seconds ) }</td>
									<td>{ new Date( report.at ).toLocaleDateString() }</td>
								</tr>
							) ) }
						</tbody>
					</table>
				</div>
			) }
		</div>
	);
}

function Tests( { data } ) {
	const groups = evaluationGroups( data );

	return (
		<Panel
			title={ __( 'Tests on examples', 'adi-trainer' ) }
			intro={ __(
				'The same examples given to several models, to compare what they answer and what they cost. Nothing is written to your site. A test spends money, so it is started by a developer, not from here.',
				'adi-trainer'
			) }
		>
			{ groups.length === 0 ? (
				<Empty
					icon="evaluations"
					title={ __( 'No examples yet', 'adi-trainer' ) }
				>
					<p>
						{ __(
							'A developer describes a few examples of the work of an agent, and what a good answer does:',
							'adi-trainer'
						) }
					</p>
					<pre>{ snippet }</pre>
				</Empty>
			) : (
				groups.map( ( group ) => (
					<Dataset key={ group.key } group={ group } />
				) )
			) }
		</Panel>
	);
}

export function Evaluations( { can } ) {
	const insights = useRead( '/insights' );
	const evaluations = useRead( '/evaluations' );

	return (
		<>
			<Answered read={ insights }>
				{ ( data ) => <Suggestions data={ data } can={ can } /> }
			</Answered>
			<Answered read={ evaluations }>
				{ ( data ) => <Tests data={ data } /> }
			</Answered>
			<Answered read={ insights }>
				{ ( data ) => <Figures data={ data } /> }
			</Answered>
		</>
	);
}
