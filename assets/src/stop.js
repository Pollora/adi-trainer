import { Button, Modal } from '@wordpress/components';
import { useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import { post } from './api';
import { Failure, Panel } from './parts';

/*
 * The emergency stop. Stopping is asked twice: the runs that wait are cancelled for
 * good. Letting the agents work again is not.
 */
export function EmergencyStop( { stopped, onChange } ) {
	const [ asking, setAsking ] = useState( false );
	const [ busy, setBusy ] = useState( false );
	const [ error, setError ] = useState( '' );
	const [ left, setLeft ] = useState( false );

	const act = async ( action ) => {
		setAsking( false );
		setBusy( true );
		setError( '' );
		setLeft( false );

		try {
			const answer = await post( '/kill-switch', { action } );
			setLeft( ! answer.complete );
		} catch ( failure ) {
			setError( failure.message );
		}

		setBusy( false );
		onChange();
	};

	return (
		<Panel
			tone={ stopped ? 'bad' : undefined }
			title={
				stopped
					? __( 'All agents are stopped', 'adi-trainer' )
					: __( 'Emergency stop', 'adi-trainer' )
			}
			intro={
				stopped
					? __(
							'Nothing runs. Agents work again when you say so; what was cancelled stays cancelled.',
							'adi-trainer'
					  )
					: __(
							'If an agent does something wrong, stop them all at once. You can let them work again afterwards.',
							'adi-trainer'
					  )
			}
		>
			{ error && <Failure>{ error }</Failure> }
			{ left && (
				<Failure>
					{ __(
						'Agents are stopped, but some waiting runs could not be cancelled. They will not run while the stop is on.',
						'adi-trainer'
					) }
				</Failure>
			) }
			<Button
				variant={ stopped ? 'primary' : 'secondary' }
				isDestructive={ ! stopped }
				isBusy={ busy }
				disabled={ busy }
				onClick={ () =>
					stopped ? act( 'resume' ) : setAsking( true )
				}
			>
				{ stopped
					? __( 'Let agents work again', 'adi-trainer' )
					: __( 'Stop all agents', 'adi-trainer' ) }
			</Button>
			{ asking && (
				<Modal
					title={ __( 'Stop all agents?', 'adi-trainer' ) }
					onRequestClose={ () => setAsking( false ) }
				>
					<p>
						{ __(
							'Runs waiting to start or waiting for an approval are cancelled for good. A run already working stops before its next step.',
							'adi-trainer'
						) }
					</p>
					<Button
						variant="primary"
						isDestructive
						onClick={ () => act( 'stop' ) }
					>
						{ __( 'Stop all agents', 'adi-trainer' ) }
					</Button>{ ' ' }
					<Button variant="tertiary" onClick={ () => setAsking( false ) }>
						{ __( 'Leave it', 'adi-trainer' ) }
					</Button>
				</Modal>
			) }
		</Panel>
	);
}
