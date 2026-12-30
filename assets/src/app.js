import apiFetch from '@wordpress/api-fetch';
import { Card, CardBody, Notice, Spinner } from '@wordpress/components';
import { useEffect, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

/**
 * What adi knows of the site, until the screens of the next issues replace it:
 * the agents that are declared.
 */
export function App() {
	const [ agents, setAgents ] = useState( null );
	const [ error, setError ] = useState( '' );

	useEffect( () => {
		apiFetch( { path: '/adi/v1/agents' } ).then( setAgents, ( reason ) =>
			setError( reason.message )
		);
	}, [] );

	if ( error ) {
		return (
			<Notice status="error" isDismissible={ false }>
				{ error }
			</Notice>
		);
	}

	if ( agents === null ) {
		return <Spinner />;
	}

	if ( agents.length === 0 ) {
		return <p>{ __( 'No agent is declared yet.', 'adi-trainer' ) }</p>;
	}

	return (
		<Card>
			<CardBody>
				<ul>
					{ agents.map( ( agent ) => (
						<li key={ agent.id }>
							{ agent.label || agent.id }
							{ ! agent.valid &&
								` — ${ __( 'declared wrong', 'adi-trainer' ) }` }
						</li>
					) ) }
				</ul>
			</CardBody>
		</Card>
	);
}
