import { Card, CardBody } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import { useRead } from '../api';
import { Answered } from '../parts';

/**
 * The agents that are declared, until the dashboard of #2 takes this page.
 */
export function Overview() {
	const agents = useRead( '/agents' );

	return (
		<Answered read={ agents }>
			{ ( list ) =>
				list.length === 0 ? (
					<p>{ __( 'No agent is declared yet.', 'adi-trainer' ) }</p>
				) : (
					<Card>
						<CardBody>
							<ul>
								{ list.map( ( agent ) => (
									<li key={ agent.id }>
										{ agent.label || agent.id }
										{ ! agent.valid &&
											` — ${ __(
												'declared wrong',
												'adi-trainer'
											) }` }
									</li>
								) ) }
							</ul>
						</CardBody>
					</Card>
				)
			}
		</Answered>
	);
}
