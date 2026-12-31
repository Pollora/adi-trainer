import {
	Button,
	SelectControl,
	TextControl,
} from '@wordpress/components';
import { useEffect, useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import { useRead } from '../api';
import { money, runsQuery } from '../format';
import { statuses } from '../labels';
import { Answered, Badge, Empty, Panel } from '../parts';
import { Run } from './run';

/** The run named after the #, so that a run has an address. */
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

export function Journal( { can } ) {
	const opened = useOpened();
	const [ filters, setFilters ] = useState( {} );
	const [ page, setPage ] = useState( 1 );
	const agents = useRead( '/agents' );
	const runs = useRead( opened ? null : `/runs?${ runsQuery( filters, page ) }` );

	if ( opened ) {
		return <Run id={ opened } can={ can } />;
	}

	const filter = ( name ) => ( value ) => {
		setFilters( { ...filters, [ name ]: value } );
		setPage( 1 );
	};
	const field = ( name, label, type = 'text' ) => (
		<TextControl
			__nextHasNoMarginBottom
			__next40pxDefaultSize
			label={ label }
			type={ type }
			value={ filters[ name ] ?? '' }
			onChange={ filter( name ) }
		/>
	);
	const choice = ( name, label, options ) => (
		<SelectControl
			__nextHasNoMarginBottom
			__next40pxDefaultSize
			label={ label }
			value={ filters[ name ] ?? '' }
			options={ [
				{ value: '', label: __( 'All', 'adi-trainer' ) },
				...options,
			] }
			onChange={ filter( name ) }
		/>
	);

	return (
		<>
			<Panel title={ __( 'Search', 'adi-trainer' ) }>
				<div className="adit-row">
				{ choice(
					'agent',
					__( 'Agent', 'adi-trainer' ),
					( agents.data ?? [] ).map( ( agent ) => ( {
						value: agent.id,
						label: agent.label || agent.id,
					} ) )
				) }
				{ choice(
					'status',
					__( 'State', 'adi-trainer' ),
					Object.entries( statuses() ).map( ( [ value, label ] ) => ( {
						value,
						label,
					} ) )
				) }
				{ field( 'from', __( 'From', 'adi-trainer' ), 'date' ) }
				{ field( 'to', __( 'To', 'adi-trainer' ), 'date' ) }
				{ can.approve &&
					field(
						'object_type',
						__( 'Object type (post, term…)', 'adi-trainer' )
					) }
				{ can.approve &&
					field( 'object_id', __( 'Object id', 'adi-trainer' ) ) }
			</div>
			</Panel>
			<Answered read={ runs }>
				{ ( list ) => (
					<Panel>
							{ list.length === 0 ? (
								<Empty
									icon="journal"
									title={ __( 'No run matches.', 'adi-trainer' ) }
								/>
							) : (
								<div className="adit-scroll"><table className="widefat striped">
									<thead>
										<tr>
											<th>{ __( 'Queued', 'adi-trainer' ) }</th>
											<th>{ __( 'Agent', 'adi-trainer' ) }</th>
											<th>{ __( 'State', 'adi-trainer' ) }</th>
											<th>{ __( 'Steps', 'adi-trainer' ) }</th>
											<th>{ __( 'Cost', 'adi-trainer' ) }</th>
										</tr>
									</thead>
									<tbody>
										{ list.map( ( run ) => (
											<tr key={ run.id }>
												<td>
													<a href={ `#${ run.id }` }>
														{ new Date(
															run.queued_at
														).toLocaleString() }
													</a>
												</td>
												<td>
													{ run.agent }
													{ run.delegated && (
														<>
															<br />
															<Badge>
																{ __(
																	'Outside assistant',
																	'adi-trainer'
																) }
															</Badge>
														</>
													) }
												</td>
												<td>
													{ statuses()[ run.status ] }
													{ run.dry_run &&
														` (${ __(
															'proposals only',
															'adi-trainer'
														) })` }
												</td>
												<td>{ run.steps }</td>
												<td>{ money( run.cost_micros ) }</td>
											</tr>
										) ) }
									</tbody>
								</table></div>
							) }
							{ runs.pages > 1 && (
								<p>
									<Button
										variant="secondary"
										disabled={ page <= 1 }
										onClick={ () => setPage( page - 1 ) }
									>
										{ __( 'Newer', 'adi-trainer' ) }
									</Button>{ ' ' }
									{ sprintf(
										/* translators: 1: page number, 2: number of pages. */
										__( 'Page %1$d of %2$d', 'adi-trainer' ),
										page,
										runs.pages
									) }{ ' ' }
									<Button
										variant="secondary"
										disabled={ page >= runs.pages }
										onClick={ () => setPage( page + 1 ) }
									>
										{ __( 'Older', 'adi-trainer' ) }
									</Button>
								</p>
							) }
					</Panel>
				) }
			</Answered>
		</>
	);
}
