import { Card, CardBody, CardHeader, Notice } from '@wordpress/components';
import { useMemo } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import { useRead } from '../api';
import { alerts, budgetUse, money, startOfDay } from '../format';
import { statuses } from '../labels';
import { Answered } from '../parts';

function alertText( { kind, count, agent } ) {
	const texts = {
		stopped: __( 'All agents are stopped.', 'adi-trainer' ),
		failed: __( 'Runs failed today: %d', 'adi-trainer' ),
		budget_exceeded: __( 'Runs over budget today: %d', 'adi-trainer' ),
		timed_out: __( 'Runs timed out today: %d', 'adi-trainer' ),
		site_budget: __(
			'The budget of the month is nearly spent.',
			'adi-trainer'
		),
		invalid: __( 'Agent %s is declared wrong.', 'adi-trainer' ),
		agent_stopped: __( 'Agent %s is stopped.', 'adi-trainer' ),
		agent_budget: __(
			'Agent %s has nearly spent its month.',
			'adi-trainer'
		),
	};

	return sprintf( texts[ kind ], count ?? agent ?? '' );
}

function Figure( { title, children } ) {
	return (
		<Card style={ { minWidth: 220, flex: 1 } }>
			<CardHeader>
				<strong>{ title }</strong>
			</CardHeader>
			<CardBody>{ children }</CardBody>
		</Card>
	);
}

export function Dashboard( { can } ) {
	// Read once, so that the question does not change at each render.
	const since = useMemo( () => startOfDay(), [] );
	const status = useRead( `/status?since=${ encodeURIComponent( since ) }` );
	const agents = useRead( '/agents' );

	return (
		<Answered read={ status }>
			{ ( site ) => (
				<Answered read={ agents }>
					{ ( list ) => {
						const today = Object.entries( site.runs ).filter(
							( [ , count ] ) => count > 0
						);
						const budget = budgetUse( site.month );

						return (
							<>
								{ alerts( site, list ).map( ( alert, index ) => (
									<Notice
										key={ index }
										status={
											alert.kind === 'stopped' ? 'error' : 'warning'
										}
										isDismissible={ false }
									>
										{ alertText( alert ) }
									</Notice>
								) ) }
								<div
									style={ {
										display: 'flex',
										flexWrap: 'wrap',
										gap: 12,
										marginTop: 12,
									} }
								>
									<Figure title={ __( 'Runs today', 'adi-trainer' ) }>
										{ today.length === 0 ? (
											<p>{ __( 'None yet.', 'adi-trainer' ) }</p>
										) : (
											<ul>
												{ today.map( ( [ state, count ] ) => (
													<li key={ state }>
														{ `${ statuses()[ state ] }: ${ count }` }
													</li>
												) ) }
											</ul>
										) }
										<a href="admin.php?page=adi-trainer-journal">
											{ __( 'Open the journal', 'adi-trainer' ) }
										</a>
									</Figure>
									<Figure
										title={ __( 'Pending approvals', 'adi-trainer' ) }
									>
										<p style={ { fontSize: 32, margin: 0 } }>
											{ site.pending_approvals }
										</p>
									</Figure>
									<Figure
										title={ __( 'Budget of the month', 'adi-trainer' ) }
									>
										<p>
											{ budget.share === null
												? sprintf(
														/* translators: %s: an amount. */
														__( '%s spent, no cap', 'adi-trainer' ),
														money( budget.used )
												  )
												: sprintf(
														/* translators: 1: amount spent, 2: cap. */
														__( '%1$s of %2$s', 'adi-trainer' ),
														money( budget.used ),
														money( site.month.cap_micros )
												  ) }
										</p>
										{ budget.share !== null && (
											<progress
												max={ 1 }
												value={ Math.min( 1, budget.share ) }
											/>
										) }
									</Figure>
									<Figure title={ __( 'Kill switch', 'adi-trainer' ) }>
										<p>
											{ site.stopped
												? __( 'On: nothing runs.', 'adi-trainer' )
												: __( 'Off.', 'adi-trainer' ) }
										</p>
										<code>wp adi stop</code>
									</Figure>
								</div>
								{ can.approve && site.pending_approvals > 0 && (
									<p>
										{ __(
											'Requests wait for your decision.',
											'adi-trainer'
										) }
									</p>
								) }
							</>
						);
					} }
				</Answered>
			) }
		</Answered>
	);
}
