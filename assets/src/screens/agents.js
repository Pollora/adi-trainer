import { useEffect, useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import { useRead } from '../api';
import { budgetUse, money } from '../format';
import { Repair, Settings } from '../settings';
import { statuses } from '../labels';
import { Answered, Badge, Empty, Meter, Panel } from '../parts';
import { Author, Authored, Offer } from './author';

function state( agent ) {
	if ( ! agent.valid ) {
		return __( 'Declared wrong', 'adi-trainer' );
	}

	if ( ! agent.settings.enabled ) {
		return __( 'Switched off', 'adi-trainer' );
	}

	return agent.stopped
		? __( 'Stopped', 'adi-trainer' )
		: __( 'Active', 'adi-trainer' );
}

function StateBadge( { agent } ) {
	let tone = 'ok';

	if ( ! agent.valid ) {
		tone = 'bad';
	} else if ( ! agent.settings.enabled ) {
		tone = 'quiet';
	} else if ( agent.stopped ) {
		tone = 'warn';
	}

	return <Badge tone={ tone }>{ state( agent ) }</Badge>;
}

function month( agent ) {
	if ( ! agent.month ) {
		return '';
	}

	const used = money( budgetUse( agent.month ).used );

	return agent.month.cap_micros === null
		? used
		: sprintf(
				/* translators: 1: amount spent, 2: cap. */
				__( '%1$s of %2$s', 'adi-trainer' ),
				used,
				money( agent.month.cap_micros )
		  );
}

function lastRun( run ) {
	if ( ! run ) {
		return __( 'Never', 'adi-trainer' );
	}

	return (
		<a href={ `admin.php?page=adi-trainer-journal#${ run.id }` }>
			{ `${ new Date( run.queued_at ).toLocaleString() } — ${
				statuses()[ run.status ]
			}` }
		</a>
	);
}

function Detail( { agent, can, reload, deleted } ) {
	const starts = agent.triggers
		?.filter( ( trigger ) => trigger.type !== 'manual' )
		.map( ( trigger ) => `${ trigger.type } ${ trigger.name }` )
		.join( ', ' );
	const rows = [
		[ __( 'State', 'adi-trainer' ), <StateBadge key="state" agent={ agent } /> ],
		[
			__( 'Declared by', 'adi-trainer' ),
			agent.origin === 'admin'
				? __( 'This admin', 'adi-trainer' )
				: __( 'The code of the site', 'adi-trainer' ),
		],
		[ __( 'What it may do', 'adi-trainer' ), agent.abilities?.join( ', ' ) ],
		[
			__( 'Starts on its own', 'adi-trainer' ),
			starts || __( 'No: only when asked', 'adi-trainer' ),
		],
		[
			__( 'When it wants to change something', 'adi-trainer' ),
			agent.dry_run
				? __(
						'It only proposes: nothing changes until you apply it',
						'adi-trainer'
				  )
				: agent.settings?.approval === 'writes'
				? __( 'It asks for your approval first', 'adi-trainer' )
				: __( 'It makes the change', 'adi-trainer' ),
		],
		[ __( 'Spent this month', 'adi-trainer' ), month( agent ) ],
		[ __( 'Last run', 'adi-trainer' ), lastRun( agent.last_run ) ],
	];

	return (
		<>
			<p>
				<a href="#agents">{ __( '← All agents', 'adi-trainer' ) }</a>
			</p>
			<Panel title={ agent.label || agent.id }>
				<div className="adit-scroll">
					<table className="widefat">
						<tbody>
							{ rows.map( ( [ name, value ] ) => (
								<tr key={ name }>
									<th>{ name }</th>
									<td>{ value || '—' }</td>
								</tr>
							) ) }
						</tbody>
					</table>
				</div>
			</Panel>
			{ agent.settings && (
				<Settings
					key={ JSON.stringify( agent.settings ) }
					agent={ agent }
					can={ can }
					reload={ reload }
				/>
			) }
			{ agent.origin === 'admin' && can.manageAgents && (
				<Authored agent={ agent } deleted={ deleted } />
			) }
			{ agent.settings_unreadable && (
				<Repair agent={ agent } can={ can } reload={ reload } />
			) }
		</>
	);
}

export function Agents( { can } ) {
	const alertPercent = can.alertPercent;
	const agents = useRead( '/agents' );
	const [ opened, setOpened ] = useState( window.location.hash.slice( 1 ) );

	useEffect( () => {
		const listen = () => setOpened( window.location.hash.slice( 1 ) );
		window.addEventListener( 'hashchange', listen );

		return () => window.removeEventListener( 'hashchange', listen );
	}, [] );

	return (
		<Answered read={ agents }>
			{ ( list ) => {
				const [ , action, id ] = opened.match( /^\/(new|edit)\/?(.*)$/ ) ?? [];

				if ( action && can.manageAgents ) {
					return (
						<Author
							id={ id || null }
							can={ can }
							done={ ( saved ) => {
								agents.reload();
								window.location.hash = saved;
							} }
						/>
					);
				}

				const agent = list.find( ( one ) => one.id === opened );

				if ( agent ) {
					return (
						<Detail
							key={ agent.id }
							agent={ agent }
							can={ can }
							reload={ agents.reload }
							deleted={ () => {
								window.location.hash = '';
								agents.reload();
							} }
						/>
					);
				}

				const create = can.manageAgents && <Offer reload={ agents.reload } />;

				return list.length === 0 ? (
					<>
						{ create }
						<Panel>
						<Empty icon="agent" title={ __( 'No agent yet', 'adi-trainer' ) }>
							<p>
								{ can.authoring && can.manageAgents
									? __(
											'An agent is an assistant with one job. Create one here, or have a developer declare it in code.',
											'adi-trainer'
									  )
									: __(
											'An agent is an assistant with one job. A developer declares it in code: the dashboard shows how.',
											'adi-trainer'
									  ) }
							</p>
						</Empty>
					</Panel>
					</>
				) : (
					<>
					{ create }
					<div className="adit-stats">
						{ list.map( ( one ) => (
							<div className="adit-stat" key={ one.id }>
								<StateBadge agent={ one } />
								<strong>
									<a href={ `#${ one.id }` }>{ one.label || one.id }</a>
								</strong>
								<span className="adit-stat__more">
									{ __( 'Last run:', 'adi-trainer' ) }{ ' ' }
									{ one.valid ? lastRun( one.last_run ) : '—' }
								</span>
								<span className="adit-stat__more">
									{ __( 'Spent this month:', 'adi-trainer' ) }{ ' ' }
									{ month( one ) || '—' }
								</span>
								{ one.month && (
									<div style={ { width: '100%' } }>
										<Meter
											{ ...budgetUse( one.month, alertPercent ) }
											label={ one.label || one.id }
										/>
									</div>
								) }
							</div>
						) ) }
					</div>
					</>
				);
			} }
		</Answered>
	);
}
