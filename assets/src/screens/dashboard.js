import { Button } from '@wordpress/components';
import { useMemo } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import { useRead } from '../api';
import { alerts, budgetUse, money, startOfDay } from '../format';
import { statuses } from '../labels';
import { Answered, Badge, Meter, Panel, Stat } from '../parts';
import { Setup } from '../setup';
import { EmergencyStop } from '../stop';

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
		site_spent: __(
			'The budget of the month is used up: no agent can work.',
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

/* Where each alert is dealt with. */
function alertLink( { kind, agent } ) {
	if ( agent ) {
		return `admin.php?page=adi-trainer-agents#${ agent }`;
	}

	return kind === 'site_budget' || kind === 'site_spent'
		? 'admin.php?page=adi-trainer-budgets'
		: 'admin.php?page=adi-trainer-journal';
}

function headline( site ) {
	if ( site.stopped ) {
		return __( 'All agents are stopped', 'adi-trainer' );
	}

	if ( budgetUse( site.month ).share >= 1 ) {
		return __(
			'The budget of the month is used up: agents cannot work',
			'adi-trainer'
		);
	}

	return site.pending_approvals > 0
		? __( 'Requests wait for your decision', 'adi-trainer' )
		: __( 'Nothing waits for you', 'adi-trainer' );
}

function Month( { site, can } ) {
	const budget = budgetUse( site.month, site.alert_percent );

	return (
		<section className="adit-hero">
			<div className="adit-hero__main">
				<h2>{ headline( site ) }</h2>
				<p>
					{ budget.share === null
						? sprintf(
								/* translators: %s: an amount. */
								__(
									'%s spent this month. No monthly budget is set.',
									'adi-trainer'
								),
								money( site.month.spent_micros )
						  )
						: sprintf(
								/* translators: 1: amount spent, 2: cap. */
								__(
									'%1$s spent this month, out of %2$s.',
									'adi-trainer'
								),
								money( site.month.spent_micros ),
								money( site.month.cap_micros )
						  ) }
					{ site.month.reserved_micros > 0 &&
						` ${ sprintf(
							/* translators: %s: an amount. */
							__( '%s is held for calls in progress.', 'adi-trainer' ),
							money( site.month.reserved_micros )
						) }` }
				</p>
				<Meter
					share={ budget.share }
					near={ budget.near }
					label={ __( 'Monthly budget used', 'adi-trainer' ) }
				/>
			</div>
			{ can.manageBudgets && budget.share >= 1 && (
				<Button variant="primary" href="admin.php?page=adi-trainer-budgets">
					{ __( 'See the budget', 'adi-trainer' ) }
				</Button>
			) }
			{ can.approve && site.pending_approvals > 0 && (
				<Button variant="primary" href="admin.php?page=adi-trainer-approvals">
					{ __( 'Read the requests', 'adi-trainer' ) }
				</Button>
			) }
		</section>
	);
}

export function Dashboard( { can } ) {
	// Read once, so that the question does not change at each render.
	const since = useMemo( () => startOfDay(), [] );
	const status = useRead( `/status?since=${ encodeURIComponent( since ) }` );
	const agents = useRead( '/agents' );
	const ever = useRead( '/runs?per_page=1' );

	return (
		<Answered read={ status }>
			{ ( site ) => (
				<Answered read={ agents }>
					{ ( list ) => {
						const today = Object.entries( site.runs ).filter(
							( [ , count ] ) => count > 0
						);
						const total = today.reduce( ( sum, [ , n ] ) => sum + n, 0 );
						const found = alerts( site, list );
						const active = list.filter(
							( agent ) =>
								agent.valid && agent.settings.enabled && ! agent.stopped
						).length;

						// First when agents are stopped, so that resuming is at hand.
						const stop = can.killSwitch && (
							<EmergencyStop
								// One key, so that what it has to say survives its move.
								key="stop"
								stopped={ site.stopped }
								onChange={ () => {
									status.reload();
									agents.reload();
								} }
							/>
						);

						return (
							<>
								<Month site={ site } can={ can } />
								{ site.stopped && stop }
								{ can.setup && can.manageAgents && ever.data && (
									<Setup
										setup={ can.setup }
										status={ site }
										list={ list }
										hasRun={ ever.data.length > 0 }
										can={ can }
									/>
								) }
								{ found.length > 0 && (
									<Panel title={ __( 'To look at', 'adi-trainer' ) }>
										<ul>
											{ found.map( ( alert, index ) => (
												<li key={ index }>
													<Badge
														tone={
															alert.kind === 'stopped' ||
															alert.kind === 'site_spent' ||
															alert.kind === 'invalid'
																? 'bad'
																: 'warn'
														}
													>
														{ __( 'Alert', 'adi-trainer' ) }
													</Badge>{ ' ' }
													<a href={ alertLink( alert ) }>
														{ alertText( alert ) }
													</a>
												</li>
											) ) }
										</ul>
									</Panel>
								) }
								<div className="adit-stats">
									<Stat
										icon="approve"
										label={ __( 'Pending approvals', 'adi-trainer' ) }
										value={ site.pending_approvals }
									/>
									<Stat
										icon="journal"
										label={ __( 'Runs today', 'adi-trainer' ) }
										value={ total }
									>
										{ today.length === 0
											? __( 'None yet.', 'adi-trainer' )
											: today
													.map(
														( [ state, count ] ) =>
															`${ statuses()[ state ] }: ${ count }`
													)
													.join( ' · ' ) }
									</Stat>
									<Stat
										icon="agent"
										label={ __( 'Active agents', 'adi-trainer' ) }
										value={ active }
									>
										<a href="admin.php?page=adi-trainer-agents">
											{ __( 'See the agents', 'adi-trainer' ) }
										</a>
									</Stat>
									<Stat
										icon="stop"
										label={ __( 'Emergency stop', 'adi-trainer' ) }
										value={
											site.stopped
												? __( 'On', 'adi-trainer' )
												: __( 'Off', 'adi-trainer' )
										}
									>
										{ site.stopped
											? __( 'Nothing runs.', 'adi-trainer' )
											: __( 'Agents may work.', 'adi-trainer' ) }
									</Stat>
								</div>
								{ ! site.stopped && stop }
							</>
						);
					} }
				</Answered>
			) }
		</Answered>
	);
}
