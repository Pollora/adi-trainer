import {
	Button,
	Modal,
	Notice,
} from '@wordpress/components';
import { useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import { post, useRead } from '../api';
import { asText, isOpen, money } from '../format';
import { statuses } from '../labels';
import { Answered, Failure, Panel } from '../parts';

/* Everything a run holds was written by a model or a visitor: it is shown as text. */
function Text( { children } ) {
	return (
		<pre style={ { whiteSpace: 'pre-wrap', margin: 0 } }>
			{ asText( children ) }
		</pre>
	);
}

/** A button that asks before it acts. */
function Confirmed( { label, question, onConfirm, busy } ) {
	const [ asking, setAsking ] = useState( false );

	return (
		<>
			<Button
				variant="secondary"
				isDestructive
				isBusy={ busy }
				disabled={ busy }
				onClick={ () => setAsking( true ) }
			>
				{ label }
			</Button>
			{ asking && (
				<Modal title={ label } onRequestClose={ () => setAsking( false ) }>
					<p>{ question }</p>
					<Button
						variant="primary"
						isDestructive
						onClick={ () => {
							setAsking( false );
							onConfirm();
						} }
					>
						{ label }
					</Button>{ ' ' }
					<Button variant="tertiary" onClick={ () => setAsking( false ) }>
						{ __( 'Leave it', 'adi-trainer' ) }
					</Button>
				</Modal>
			) }
		</>
	);
}

/** What an undo could not put back. */
function Left( { title, list } ) {
	return list.length === 0 ? null : (
		<>
			<p>{ title }</p>
			<ul>
				{ list.map( ( one, index ) => (
					<li key={ index }>
						{ `${ one.ability } — ${ one.type ?? '' } ${
							one.object_id ?? ''
						}: ${ one.why }` }
					</li>
				) ) }
			</ul>
		</>
	);
}

export function Run( { id, can } ) {
	const run = useRead( `/runs/${ id }` );
	// What a run changed is content, read by those who approve.
	const changes = useRead( can.approve ? `/runs/${ id }/changes` : null );
	const [ busy, setBusy ] = useState( false );
	const [ outcome, setOutcome ] = useState( null );

	const act = async ( verb ) => {
		setBusy( true );
		setOutcome( null );

		try {
			setOutcome( await post( `/runs/${ id }/${ verb }` ) );
		} catch ( failure ) {
			setOutcome( { ...failure.data, error: failure.message } );
		}

		setBusy( false );
		run.reload();
		changes.reload();
	};

	return (
		<>
			<p>
				<a href="#journal">{ __( '← All runs', 'adi-trainer' ) }</a>
			</p>
			{ outcome?.error && <Failure>{ outcome.error }</Failure> }
			{ outcome?.restored !== undefined && (
				<Notice
					status={ outcome.complete ? 'success' : 'warning' }
					isDismissible={ false }
				>
					{ sprintf(
						/* translators: %d: number of changes. */
						__( 'Changes put back: %d', 'adi-trainer' ),
						outcome.restored
					) }
				</Notice>
			) }
			{ outcome?.conflicts && (
				<Left
					title={ __( 'Changed since the run:', 'adi-trainer' ) }
					list={ outcome.conflicts }
				/>
			) }
			{ outcome?.unrestored && (
				<Left
					title={ __( 'Could not be put back:', 'adi-trainer' ) }
					list={ outcome.unrestored }
				/>
			) }
			<Answered read={ run }>
				{ ( data ) => (
					<>
						<Panel
							title={ `${ data.agent } — ${
								statuses()[ data.status ]
							}` }
							actions={
								<>
									{ can.approve && isOpen( data.status ) && (
										<Confirmed
											busy={ busy }
											label={ __( 'Cancel the run', 'adi-trainer' ) }
											question={ __(
												'The run stops before its next call. What it already wrote stays.',
												'adi-trainer'
											) }
											onConfirm={ () => act( 'cancel' ) }
										/>
									) }
									{ can.approve &&
										! isOpen( data.status ) &&
										changes.data?.some(
											( change ) => change.status === 'applied'
										) && (
											<Confirmed
												busy={ busy }
												label={ __( 'Undo the run', 'adi-trainer' ) }
												question={ __(
													'What the run wrote is put back, unless something changed since.',
													'adi-trainer'
												) }
												onConfirm={ () => act( 'undo' ) }
											/>
										) }
								</>
							}
						>
								<p>
									{ `${ new Date(
										data.queued_at
									).toLocaleString() } · ${ data.trigger.type } ${
										data.trigger.name
									} · ${ money( data.cost_micros ) }` }
									{ data.delegated &&
										` · ${ __(
											'asked by an outside assistant',
											'adi-trainer'
										) }` }
								</p>
								{ data.reason && <Text>{ data.reason }</Text> }
								{ data.inputs !== undefined && (
									<>
										<h3>{ __( 'Inputs', 'adi-trainer' ) }</h3>
										<Text>{ data.inputs }</Text>
									</>
								) }
						</Panel>
						<Panel title={ __( 'What happened', 'adi-trainer' ) }>
						<div className="adit-scroll">
						<table className="widefat striped">
							<tbody>
								{ data.events.map( ( event, index ) => (
									<tr key={ index }>
										<td>
											{ new Date( event.at ).toLocaleTimeString() }
										</td>
										<td>{ event.type }</td>
										<td>
											<Text>{ event.details }</Text>
										</td>
									</tr>
								) ) }
							</tbody>
						</table>
						</div>
						</Panel>
					</>
				) }
			</Answered>
			{ changes.data?.length > 0 && (
				<Panel title={ __( 'Changes', 'adi-trainer' ) }>
					<div className="adit-scroll">
					<table className="widefat striped">
						<tbody>
							{ changes.data.map( ( change ) => (
								<tr key={ change.id }>
									<td>{ change.ability }</td>
									<td>{ `${ change.type ?? '' } ${
										change.object_id ?? ''
									}` }</td>
									<td>{ change.status }</td>
								</tr>
							) ) }
						</tbody>
					</table>
					</div>
				</Panel>
			) }
		</>
	);
}
