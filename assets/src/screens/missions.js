import { Button, CheckboxControl, Notice } from '@wordpress/components';
import { useEffect, useState } from '@wordpress/element';
import { __, _n, sprintf } from '@wordpress/i18n';
import { post, useRead } from '../api';
import { diagramSource, money, stepState } from '../format';
import { Icon } from '../icons';
import { missionStatuses, stepStatuses } from '../labels';
import { Answered, Badge, Empty, Failure, Meter, Panel } from '../parts';

/* How often a mission that moves is read again, in milliseconds. */
const EVERY = 4000;

/** The mission named after the #, so that each has an address. */
function useOpened() {
	const read = () => window.location.hash.slice( 1 );
	const [ opened, setOpened ] = useState( read );

	useEffect( () => {
		const listen = () => setOpened( read() );
		window.addEventListener( 'hashchange', listen );

		return () => window.removeEventListener( 'hashchange', listen );
	}, [] );

	return /^[a-f0-9-]{36}$/.test( opened ) ? opened : '';
}

/** A write, what stopped it, and whether it is under way. */
function useAction() {
	const [ state, setState ] = useState( { busy: false } );
	const run = async ( path, data, done ) => {
		setState( { busy: true } );

		try {
			const answer = await post( path, data );
			setState( { busy: false } );
			done?.( answer );
		} catch ( failure ) {
			setState( { busy: false, error: failure.message } );
		}
	};

	return { ...state, run };
}

function Diagram( { source } ) {
	const [ drawn, setDrawn ] = useState( '' );

	useEffect( () => {
		let asked = true;

		window
			.adiTrainerDiagram?.( source )
			.then( ( svg ) => asked && setDrawn( svg ) )
			// The list of steps says the same.
			.catch( () => asked && setDrawn( '' ) );

		return () => {
			asked = false;
		};
	}, [ source ] );

	return drawn ? (
		<div
			className="adit-diagram"
			role="img"
			aria-label={ __(
				'Diagram of the mission. The steps are listed below.',
				'adi-trainer'
			) }
			// Written by Mermaid in its strict mode, from the labels of the code.
			dangerouslySetInnerHTML={ { __html: drawn } }
		/>
	) : null;
}

function Declared( { can, missions, problems, names } ) {
	const [ dry, setDry ] = useState( {} );
	const action = useAction();
	const start = ( id ) =>
		action.run(
			`/missions/${ id }/start`,
			{ dry_run: !! dry[ id ] },
			( run ) => {
				window.location.hash = run.id;
			}
		);

	return (
		<Panel
			title={ __( 'Missions you can start', 'adi-trainer' ) }
			intro={ __(
				'Each one is written by a developer of this site: which agents work, in what order, and where you are asked.',
				'adi-trainer'
			) }
		>
			{ action.error && <Failure>{ action.error }</Failure> }
			{ problems.length > 0 && (
				<Notice status="warning" isDismissible={ false }>
					{ __( 'Left out, declared wrong:', 'adi-trainer' ) }{ ' ' }
					{ problems.join( ' ' ) }
				</Notice>
			) }
			{ missions.length === 0 && (
				<Empty
					icon="missions"
					title={ __( 'No mission yet', 'adi-trainer' ) }
				>
					<p>
						{ __(
							'A developer declares one in a plugin or the theme, for example:',
							'adi-trainer'
						) }
					</p>
					<pre>
						{ `Adi::mission('weekly-news')\n    ->step('research', 'researcher')\n    ->step('write', 'writer', after: ['research'])\n    ->checkpoint('review', 'Publish this draft?', after: ['write']);` }
					</pre>
				</Empty>
			) }
			{ missions.map( ( mission ) => (
				<div className="adit-row" key={ mission.id }>
					<div className="adit-row__about">
						<h3>{ mission.label }</h3>
						<ol className="adit-chain">
							{ mission.steps.map( ( step ) => (
								<li key={ step.id }>
									<Icon
										name={ step.kind === 'checkpoint' ? 'approve' : 'agent' }
										size={ 15 }
									/>
									{ step.kind === 'checkpoint'
										? step.question
										: `${ step.label } · ${
												names[ step.agent ] ?? step.agent
										  }` }
								</li>
							) ) }
						</ol>
					</div>
					{ can.runTasks && (
						<div className="adit-row__choice">
							<CheckboxControl
								__nextHasNoMarginBottom
								label={ __( 'Try without changing anything', 'adi-trainer' ) }
								checked={ !! dry[ mission.id ] }
								onChange={ ( checked ) =>
									setDry( { ...dry, [ mission.id ]: checked } )
								}
							/>
							<Button
								variant="primary"
								disabled={ action.busy }
								onClick={ () => start( mission.id ) }
							>
								{ __( 'Start', 'adi-trainer' ) }
							</Button>
						</div>
					) }
				</div>
			) ) }
		</Panel>
	);
}

function Started( { list, pages, page, setPage } ) {
	if ( list.length === 0 ) {
		return null;
	}

	return (
		<Panel title={ __( 'Missions started', 'adi-trainer' ) }>
			<div className="adit-scroll">
				<table className="widefat striped">
					<thead>
						<tr>
							<th>{ __( 'Started', 'adi-trainer' ) }</th>
							<th>{ __( 'Mission', 'adi-trainer' ) }</th>
							<th>{ __( 'State', 'adi-trainer' ) }</th>
							<th>{ __( 'Steps done', 'adi-trainer' ) }</th>
							<th>{ __( 'Cost', 'adi-trainer' ) }</th>
						</tr>
					</thead>
					<tbody>
						{ list.map( ( run ) => {
							const [ words, tone ] = missionStatuses()[ run.status ];

							return (
								<tr key={ run.id }>
									<td>
										<a href={ `#${ run.id }` }>
											{ new Date( run.created_at ).toLocaleString() }
										</a>
									</td>
									<td>
										{ run.label }
										{ run.dry_run &&
											` (${ __( 'proposals only', 'adi-trainer' ) })` }
									</td>
									<td>
										<Badge tone={ tone }>{ words }</Badge>
										{ run.failed_actions > 0 && (
											<>
												{ ' ' }
												<Badge tone="bad">
													{ sprintf(
														/* translators: %d: a number of actions. */
														_n(
															'%d action failed',
															'%d actions failed',
															run.failed_actions,
															'adi-trainer'
														),
														run.failed_actions
													) }
												</Badge>
											</>
										) }
									</td>
									<td>{ `${ run.done } / ${ run.total }` }</td>
									<td>{ money( run.cost_micros ) }</td>
								</tr>
							);
						} ) }
					</tbody>
				</table>
			</div>
			{ pages > 1 && (
				<p>
					<Button
						variant="secondary"
						disabled={ page <= 1 }
						onClick={ () => setPage( page - 1 ) }
					>
						{ __( 'Newer', 'adi-trainer' ) }
					</Button>{ ' ' }
					<Button
						variant="secondary"
						disabled={ page >= pages }
						onClick={ () => setPage( page + 1 ) }
					>
						{ __( 'Older', 'adi-trainer' ) }
					</Button>
				</p>
			) }
		</Panel>
	);
}

function Step( { step, mission, can, names, action, reload } ) {
	let [ words, tone ] = stepStatuses()[ stepState( step ) ];

	if ( tone === 'warn' && ! can.approve ) {
		words = __( 'Waiting for someone who may approve', 'adi-trainer' );
	}

	const decide = ( verb ) =>
		action.run(
			`/mission-runs/${ mission.id }/checkpoints/${ step.id }/${ verb }`,
			{},
			reload
		);
	const failures = step.failures ?? [];
	const whole = stepState( step ) === 'done';
	const answer =
		step.result === undefined || step.result === null
			? ''
			: typeof step.result === 'string'
			? step.result
			: JSON.stringify( step.result, null, 2 );

	return (
		<li
			className={ `adit-step${
				whole ? ' adit-step--done' : ''
			}${ tone === 'warn' ? ' adit-step--next' : '' }` }
		>
			<span className="adit-step__icon">
				<Icon
					name={
						whole
							? 'check'
							: step.kind === 'checkpoint'
							? 'approve'
							: 'agent'
					}
				/>
			</span>
			<div>
				<h3>
					{ step.kind === 'checkpoint' ? step.question : step.label }{ ' ' }
					<Badge tone={ tone }>{ words }</Badge>
				</h3>
				<p>
					{ step.kind === 'checkpoint'
						? __( 'A person decides whether the mission goes on.', 'adi-trainer' )
						: names[ step.agent ] ?? step.agent }
					{ step.run && (
						<>
							{ ` · ${ money( step.run.cost_micros ) } · ` }
							<a
								href={ `admin.php?page=adi-trainer-journal#${ step.run.id }` }
							>
								{ __( 'See what it did', 'adi-trainer' ) }
							</a>
						</>
					) }
				</p>
				{ step.reason && <Failure>{ step.reason }</Failure> }
				{ failures.length > 0 && (
					<Failure>
						{ failures.map( ( failure, rank ) => (
							<span className="adit-failed" key={ rank }>
								{ sprintf(
									/* translators: %s: an action of an agent. */
									__( 'Not done: %s.', 'adi-trainer' ),
									failure.label
								) }{ ' ' }
								{ failure.error }
							</span>
						) ) }
					</Failure>
				) }
				{ answer && (
					<details>
						<summary>{ __( 'What it answered', 'adi-trainer' ) }</summary>
						<pre>{ answer }</pre>
					</details>
				) }
				{ stepState( step ) === 'approval' && can.approve && (
					<p>
						<Button
							variant="primary"
							href="admin.php?page=adi-trainer-approvals"
						>
							{ __( 'Read and approve', 'adi-trainer' ) }
						</Button>
					</p>
				) }
				{ step.status === 'waiting' && can.approve && (
					<p className="adit-actions">
						<Button
							variant="primary"
							disabled={ action.busy }
							onClick={ () => decide( 'approve' ) }
						>
							{ __( 'Yes, go on', 'adi-trainer' ) }
						</Button>
						<Button
							variant="secondary"
							isDestructive
							disabled={ action.busy }
							onClick={ () => decide( 'refuse' ) }
						>
							{ __( 'No, stop the mission', 'adi-trainer' ) }
						</Button>
					</p>
				) }
			</div>
		</li>
	);
}

function Undone( { undone, steps } ) {
	const label = ( id ) => steps.find( ( step ) => step.id === id )?.label ?? id;

	return (
		<Notice
			status={ undone.complete ? 'success' : 'warning' }
			isDismissible={ false }
		>
			{ undone.steps.length === 0 &&
				__( 'This mission changed nothing: nothing to undo.', 'adi-trainer' ) }
			{ undone.steps.length > 0 &&
				undone.complete &&
				__( 'Everything the mission changed was put back.', 'adi-trainer' ) }
			{ ! undone.complete &&
				undone.steps
					.filter( ( step ) => ! step.complete )
					.map( ( step ) => (
						<p key={ step.step }>
							{ sprintf(
								/* translators: 1: a step, 2: why it could not be undone. */
								__( '%1$s: %2$s', 'adi-trainer' ),
								label( step.step ),
								step.why ??
									__(
										'some of what it did could not be put back and was left as it is. See what it did in the Journal.',
										'adi-trainer'
									)
							) }
						</p>
					) ) }
		</Notice>
	);
}

function Mission( { id, can, names } ) {
	const read = useRead( `/mission-runs/${ id }` );
	const action = useAction();
	const [ undone, setUndone ] = useState( null );
	const [ asked, setAsked ] = useState( '' );
	const moving = [ 'running', 'waiting' ].includes( read.data?.status );
	const { reload } = read;

	useEffect( () => {
		if ( ! moving ) {
			return;
		}

		const timer = window.setInterval( reload, EVERY );

		return () => window.clearInterval( timer );
	}, [ moving, reload ] );

	return (
		<>
			<p>
				<a href="#">{ __( '← All missions', 'adi-trainer' ) }</a>
			</p>
			<Answered read={ read }>
				{ ( mission ) => {
					const [ words, tone ] = missionStatuses()[ mission.status ];
					// Two clicks, the second on a button that says what it does.
					const confirmed = ( name, label, sure, go ) => (
						<Button
							variant="secondary"
							isDestructive={ asked === name }
							disabled={ action.busy }
							onClick={ () => {
								if ( asked !== name ) {
									return setAsked( name );
								}

								setAsked( '' );
								go();
							} }
						>
							{ asked === name ? sure : label }
						</Button>
					);

					return (
						<>
							{ action.error && <Failure>{ action.error }</Failure> }
							{ undone && (
								<Undone undone={ undone } steps={ mission.steps } />
							) }
							<Panel
								title={ mission.label }
								intro={ sprintf(
									/* translators: 1: a date, 2: an amount. */
									__( 'Started %1$s · %2$s spent', 'adi-trainer' ),
									new Date( mission.created_at ).toLocaleString(),
									money( mission.cost_micros )
								) }
								actions={
									<>
										<Badge tone={ tone }>{ words }</Badge>
										{ can.approve &&
											moving &&
											confirmed(
												'cancel',
												__( 'Cancel', 'adi-trainer' ),
												__( 'Yes, cancel this mission', 'adi-trainer' ),
												() =>
													action.run(
														`/mission-runs/${ id }/cancel`,
														{},
														reload
													)
											) }
										{ can.approve &&
											! moving &&
											! mission.dry_run &&
											confirmed(
												'undo',
												__( 'Undo the mission', 'adi-trainer' ),
												__( 'Yes, put everything back', 'adi-trainer' ),
												() =>
													action.run(
														`/mission-runs/${ id }/undo`,
														{},
														setUndone
													)
											) }
									</>
								}
							>
								{ mission.dry_run && (
									<Notice status="info" isDismissible={ false }>
										{ __(
											'A try: agents propose, nothing is changed.',
											'adi-trainer'
										) }
									</Notice>
								) }
								{ mission.reason && <Failure>{ mission.reason }</Failure> }
								{ mission.steps.some(
									( step ) => step.failures?.length
								) && (
									<Notice status="warning" isDismissible={ false }>
										{ __(
											'Not everything was done: an action failed. See the steps below.',
											'adi-trainer'
										) }
									</Notice>
								) }
								<Meter
									progress
									share={ mission.done / mission.total }
									label={ __( 'Steps done', 'adi-trainer' ) }
								/>
								<p className="adit-muted">
									{ sprintf(
										/* translators: 1: steps done, 2: steps in all. */
										__( '%1$d of %2$d steps done', 'adi-trainer' ),
										mission.done,
										mission.total
									) }
								</p>
								<Diagram
									source={ diagramSource(
										mission.diagram,
										mission.steps,
										__( 'Your decision', 'adi-trainer' )
									) }
								/>
							</Panel>
							<Panel title={ __( 'Step by step', 'adi-trainer' ) }>
								<ol className="adit-steps">
									{ mission.steps.map( ( step ) => (
										<Step
											key={ step.id }
											step={ step }
											mission={ mission }
											can={ can }
											names={ names }
											action={ action }
											reload={ reload }
										/>
									) ) }
								</ol>
							</Panel>
						</>
					);
				} }
			</Answered>
		</>
	);
}

export function Missions( { can } ) {
	const opened = useOpened();
	const [ page, setPage ] = useState( 1 );
	const agents = useRead( '/agents' );
	const declared = useRead( opened ? null : '/missions' );
	const started = useRead( opened ? null : `/mission-runs?page=${ page }` );
	const names = Object.fromEntries(
		( agents.data ?? [] ).map( ( agent ) => [
			agent.id,
			agent.label || agent.id,
		] )
	);

	if ( opened ) {
		return <Mission key={ opened } id={ opened } can={ can } names={ names } />;
	}

	return (
		<>
			<Answered read={ declared }>
				{ ( data ) => (
					<Declared
						can={ can }
						missions={ data.missions }
						problems={ data.problems }
						names={ names }
					/>
				) }
			</Answered>
			<Answered read={ started }>
				{ ( list ) => (
					<Started
						list={ list }
						pages={ started.pages }
						page={ page }
						setPage={ setPage }
					/>
				) }
			</Answered>
		</>
	);
}
