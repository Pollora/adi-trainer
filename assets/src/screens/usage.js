import apiFetch from '@wordpress/api-fetch';
import { Button, SelectControl } from '@wordpress/components';
import { useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import { useRead } from '../api';
import { hours, lastMonths, money, percent, usageBy } from '../format';
import { Answered, Empty, Failure, Panel, Stat } from '../parts';

const snippet = `Adi::agent( 'your-agent' )->timeSaved( 5 ); // minutes per job`;

const monthName = ( month ) =>
	new Date( `${ month }-01T12:00:00` ).toLocaleDateString( undefined, {
		month: 'long',
		year: 'numeric',
	} );

/* The file is read with the session, so that no key travels in an address. */
async function download( query ) {
	const response = await apiFetch( {
		path: `/adi/v1/usage?${ query }&format=csv`,
		parse: false,
	} );
	const url = URL.createObjectURL( await response.blob() );
	const link = document.createElement( 'a' );
	link.href = url;
	link.download = `adi-usage-${ new URLSearchParams( query ).get( 'from' ) }-${ new URLSearchParams( query ).get( 'to' ) }.csv`;
	link.click();
	URL.revokeObjectURL( url );
}

function Period( { from, to, choose, query } ) {
	const [ error, setError ] = useState( '' );
	const options = lastMonths( 24 ).map( ( month ) => ( {
		value: month,
		label: monthName( month ),
	} ) );
	// A period never runs backwards, nor over more than twelve months.
	const ordered = ( start, end ) => {
		const months = lastMonths( 24 );
		const newest = months.indexOf( end );
		const oldest = Math.min(
			Math.max( months.indexOf( start ), newest ),
			newest + 11
		);

		choose( { from: months[ oldest ], to: end } );
	};
	const select = ( label, value, onChange ) => (
		<SelectControl
			__nextHasNoMarginBottom
			__next40pxDefaultSize
			label={ label }
			value={ value }
			options={ options }
			onChange={ onChange }
		/>
	);

	return (
		<Panel
			title={ __( 'Period', 'adi-trainer' ) }
			intro={ __( 'Up to twelve months at once.', 'adi-trainer' ) }
		>
			<div className="adit-period">
				{ select( __( 'From', 'adi-trainer' ), from, ( start ) =>
					ordered( start, start > to ? start : to )
				) }
				{ select( __( 'To', 'adi-trainer' ), to, ( end ) =>
					ordered( from, end )
				) }
				<Button
					__next40pxDefaultSize
					variant="secondary"
					onClick={ () => {
						setError( '' );
						download( query ).catch( () =>
							setError(
								__( 'The file could not be made.', 'adi-trainer' )
							)
						);
					} }
				>
					{ __( 'Download as CSV', 'adi-trainer' ) }
				</Button>
			</div>
			{ error && <Failure>{ error }</Failure> }
		</Panel>
	);
}

function Table( { title, intro, first, groups, name } ) {
	return (
		<Panel title={ title } intro={ intro }>
			<div className="adit-scroll">
				<table className="adit-table">
					<thead>
						<tr>
							<th>{ first }</th>
							<th>{ __( 'Jobs done', 'adi-trainer' ) }</th>
							<th>{ __( 'Failed', 'adi-trainer' ) }</th>
							<th>{ __( 'Approved as proposed', 'adi-trainer' ) }</th>
							<th>{ __( 'Cost', 'adi-trainer' ) }</th>
							<th>{ __( 'Tests and simulations', 'adi-trainer' ) }</th>
							<th>{ __( 'Time saved (estimate)', 'adi-trainer' ) }</th>
						</tr>
					</thead>
					<tbody>
						{ groups.map( ( group ) => (
							<tr key={ group.key }>
								<td>{ name( group ) }</td>
								<td>{ group.completed }</td>
								<td>
									{ sprintf(
										/* translators: 1: failed runs, 2: finished runs. */
										__( '%1$d of %2$d', 'adi-trainer' ),
										group.failed,
										group.finished
									) }
								</td>
								<td>
									{ group.decisions === 0
										? '—'
										: sprintf(
												/* translators: 1: percentage, 2: changes approved, 3: changes decided. */
												__( '%1$d%% (%2$d of %3$d)', 'adi-trainer' ),
												percent( group.approved, group.decisions ),
												group.approved,
												group.decisions
										  ) }
								</td>
								<td>{ money( group.cost_micros ) }</td>
								<td>{ money( group.test_cost_micros ) }</td>
								<td>{ hours( group.saved_minutes ) }</td>
							</tr>
						) ) }
					</tbody>
				</table>
			</div>
		</Panel>
	);
}

function Report( { rows } ) {
	if ( rows.length === 0 ) {
		return (
			<Panel>
				<Empty
					icon="usage"
					title={ __( 'Nothing over this period', 'adi-trainer' ) }
				>
					<p>
						{ __(
							'No agent worked then. Choose other months above.',
							'adi-trainer'
						) }
					</p>
				</Empty>
			</Panel>
		);
	}

	const [ total ] = usageBy( rows, () => 'all' );
	const missions = usageBy( rows, ( row ) => row.mission );
	const months = usageBy( rows, ( row ) => row.month ).sort( ( a, b ) =>
		a.key.localeCompare( b.key )
	);

	return (
		<>
			<div className="adit-stats">
				<Stat
					icon="budgets"
					label={ __( 'Cost', 'adi-trainer' ) }
					value={ money( total.cost_micros + total.test_cost_micros ) }
				>
					{ total.test_cost_micros > 0 &&
						sprintf(
							/* translators: %s: an amount. */
							__( 'of which tests and simulations: %s', 'adi-trainer' ),
							money( total.test_cost_micros )
						) }
				</Stat>
				<Stat
					icon="check"
					label={ __( 'Jobs done', 'adi-trainer' ) }
					value={ total.completed }
				>
					{ total.failed > 0 &&
						sprintf(
							/* translators: %d: a number of runs. */
							__( '%d failed', 'adi-trainer' ),
							total.failed
						) }
				</Stat>
				<Stat
					icon="approve"
					label={ __( 'Approved as proposed', 'adi-trainer' ) }
					value={
						total.decisions === 0
							? '—'
							: `${ percent( total.approved, total.decisions ) }%`
					}
				/>
				<Stat
					icon="task"
					label={ __( 'Time saved (estimate)', 'adi-trainer' ) }
					value={ hours( total.saved_minutes ) }
				>
					{ total.saved_minutes !== null &&
						__( 'From what developers declared per job.', 'adi-trainer' ) }
				</Stat>
			</div>
			{ total.saved_minutes === null && (
				<Panel
					title={ __( 'Show the time saved', 'adi-trainer' ) }
					intro={ __(
						'A developer says how long one job of an agent takes a person, and the report counts it for every job done:',
						'adi-trainer'
					) }
				>
					<pre>{ snippet }</pre>
				</Panel>
			) }
			<Table
				title={ __( 'By agent', 'adi-trainer' ) }
				first={ __( 'Agent', 'adi-trainer' ) }
				groups={ usageBy( rows, ( row ) => row.agent ) }
				name={ ( group ) => group.row.agent_label }
			/>
			{ missions.length > 0 && (
				<Table
					title={ __( 'By mission', 'adi-trainer' ) }
					intro={ __(
						'Part of the figures by agent, for the work done inside a mission.',
						'adi-trainer'
					) }
					first={ __( 'Mission', 'adi-trainer' ) }
					groups={ missions }
					name={ ( group ) => group.row.mission_label }
				/>
			) }
			{ months.length > 1 && (
				<Table
					title={ __( 'By month', 'adi-trainer' ) }
					first={ __( 'Month', 'adi-trainer' ) }
					groups={ months }
					name={ ( group ) => monthName( group.key ) }
				/>
			) }
		</>
	);
}

export function Usage() {
	const [ period, setPeriod ] = useState( () => {
		const [ current ] = lastMonths( 1 );

		return { from: current, to: current };
	} );
	const query = new URLSearchParams( period ).toString();
	const usage = useRead( `/usage?${ query }` );

	return (
		<>
			<Period { ...period } choose={ setPeriod } query={ query } />
			<Answered read={ usage }>
				{ ( data ) => <Report rows={ data.rows } /> }
			</Answered>
		</>
	);
}
