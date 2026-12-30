import { Card, CardBody } from '@wordpress/components';
import { useEffect, useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import { useRead } from '../api';
import { budgetUse, money } from '../format';
import { Repair, Settings } from '../settings';
import { statuses } from '../labels';
import { Answered } from '../parts';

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

function Detail( { agent, can, reload } ) {
	const rows = [
		[ __( 'State', 'adi-trainer' ), state( agent ) ],
		[ __( 'Origin', 'adi-trainer' ), __( 'Code', 'adi-trainer' ) ],
		[ __( 'Abilities', 'adi-trainer' ), agent.abilities?.join( ', ' ) ],
		[
			__( 'Triggers', 'adi-trainer' ),
			agent.triggers
				?.map( ( trigger ) => `${ trigger.type } ${ trigger.name }` )
				.join( ', ' ),
		],
		[
			__( 'Writes', 'adi-trainer' ),
			agent.dry_run
				? __( 'Only proposes them', 'adi-trainer' )
				: __( 'Makes them', 'adi-trainer' ),
		],
		[ __( 'Spent this month', 'adi-trainer' ), month( agent ) ],
		[ __( 'Last run', 'adi-trainer' ), lastRun( agent.last_run ) ],
	];

	return (
		<>
			<p>
				<a href="#agents">{ __( '← All agents', 'adi-trainer' ) }</a>
			</p>
			<Card>
				<CardBody>
					<h2>{ agent.label || agent.id }</h2>
					<table className="widefat striped">
						<tbody>
							{ rows.map( ( [ name, value ] ) => (
								<tr key={ name }>
									<th>{ name }</th>
									<td>{ value || '—' }</td>
								</tr>
							) ) }
						</tbody>
					</table>
				</CardBody>
			</Card>
			{ agent.settings && (
				<Settings
					key={ JSON.stringify( agent.settings ) }
					agent={ agent }
					can={ can }
					reload={ reload }
				/>
			) }
			{ agent.settings_unreadable && (
				<Repair agent={ agent } can={ can } reload={ reload } />
			) }
		</>
	);
}

export function Agents( { can } ) {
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
				const agent = list.find( ( one ) => one.id === opened );

				if ( agent ) {
					return (
						<Detail agent={ agent } can={ can } reload={ agents.reload } />
					);
				}

				return list.length === 0 ? (
					<p>{ __( 'No agent is declared yet.', 'adi-trainer' ) }</p>
				) : (
					<table className="widefat striped" style={ { marginTop: 12 } }>
						<thead>
							<tr>
								<th>{ __( 'Agent', 'adi-trainer' ) }</th>
								<th>{ __( 'Origin', 'adi-trainer' ) }</th>
								<th>{ __( 'State', 'adi-trainer' ) }</th>
								<th>{ __( 'Last run', 'adi-trainer' ) }</th>
								<th>{ __( 'Spent this month', 'adi-trainer' ) }</th>
							</tr>
						</thead>
						<tbody>
							{ list.map( ( one ) => (
								<tr key={ one.id }>
									<td>
										<a href={ `#${ one.id }` }>
											{ one.label || one.id }
										</a>
									</td>
									<td>{ __( 'Code', 'adi-trainer' ) }</td>
									<td>{ state( one ) }</td>
									<td>{ one.valid ? lastRun( one.last_run ) : '—' }</td>
									<td>{ month( one ) || '—' }</td>
								</tr>
							) ) }
						</tbody>
					</table>
				);
			} }
		</Answered>
	);
}
