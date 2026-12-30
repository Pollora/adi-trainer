import {
	Button,
	CheckboxControl,
	Notice,
	SelectControl,
	TextareaControl,
} from '@wordpress/components';
import { useRef, useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import { post, useRead } from '../api';
import { money } from '../format';
import { Answered, Failure, Panel } from '../parts';

/** One key per task written, so that a double click starts one run. */
const newKey = () =>
	`${ Date.now() }-${ Math.random().toString( 36 ).slice( 2 ) }`;

function Estimate( { estimate } ) {
	const amount = ( micros ) =>
		micros === null ? __( 'unknown', 'adi-trainer' ) : money( micros );

	if ( estimate.model === null ) {
		return (
			<Notice status="warning" isDismissible={ false }>
				{ __(
					'No configured model may do this task: the run would fail.',
					'adi-trainer'
				) }
			</Notice>
		);
	}

	return (
		<Notice status="info" isDismissible={ false }>
			<p>
				{ sprintf(
					/* translators: 1: a model, 2: an amount. */
					__( 'One call to %1$s costs at most %2$s.', 'adi-trainer' ),
					estimate.model,
					amount( estimate.call_micros )
				) }{ ' ' }
				{ __( 'A run makes as many calls as it needs.', 'adi-trainer' ) }
			</p>
			<p>
				{ sprintf(
					/* translators: 1: the cap of a run, 2: the average of past runs. */
					__( 'Cap of a run: %1$s. Past runs: %2$s.', 'adi-trainer' ),
					amount( estimate.run_cap_micros ),
					amount( estimate.average_run_micros )
				) }
			</p>
		</Notice>
	);
}

export function Task() {
	const agents = useRead( '/tasks/agents' );
	const [ agent, setAgent ] = useState( '' );
	const [ task, setTask ] = useState( '' );
	const [ dryRun, setDryRun ] = useState( false );
	const [ estimate, setEstimate ] = useState( null );
	const [ outcome, setOutcome ] = useState( null );
	const [ busy, setBusy ] = useState( false );
	const key = useRef( newKey() );

	// What was priced or sent is no longer what is written.
	const write = ( set ) => ( value ) => {
		set( value );
		setEstimate( null );
		setOutcome( null );
		key.current = newKey();
	};

	const send = async ( path, data, keep ) => {
		setBusy( true );
		setOutcome( null );

		try {
			keep( await post( path, data ) );
		} catch ( failure ) {
			setOutcome( { error: failure.message } );
		}

		setBusy( false );
	};

	const inputs = task.trim() === '' ? {} : { task };

	return (
		<Answered read={ agents }>
			{ ( list ) => {
				const chosen = list.find( ( one ) => one.id === agent );

				return (
					<Panel>
						<div className="adit-form">
							{ outcome?.error && <Failure>{ outcome.error }</Failure> }
							{ outcome?.id && (
								<Notice status="success" isDismissible={ false }>
									{ __( 'The task is queued.', 'adi-trainer' ) }{ ' ' }
									<a
										href={ `admin.php?page=adi-trainer-journal#${ outcome.id }` }
									>
										{ __( 'Follow the run', 'adi-trainer' ) }
									</a>
								</Notice>
							) }
							<h2>{ __( '1. Choose who does it', 'adi-trainer' ) }</h2>
							<SelectControl
								__next40pxDefaultSize
								label={ __( 'Agent', 'adi-trainer' ) }
								value={ agent }
								options={ [
									{
										value: '',
										label: __( 'Choose an agent', 'adi-trainer' ),
									},
									...list.map( ( one ) => ( {
										value: one.id,
										label: one.label || one.id,
									} ) ),
								] }
								onChange={ write( setAgent ) }
							/>
							<h2>{ __( '2. Say what it should work on', 'adi-trainer' ) }</h2>
							<TextareaControl
								label={ __( 'Task', 'adi-trainer' ) }
								help={ __(
									'Plain words are enough, for example the page to work on and what you expect. The agent keeps its own instructions.',
									'adi-trainer'
								) }
								rows={ 6 }
								value={ task }
								onChange={ write( setTask ) }
							/>
							<h2>{ __( '3. Try it safely, or run it', 'adi-trainer' ) }</h2>
							<CheckboxControl
								label={ __(
									'Try without changing anything: the agent proposes, you apply later if you want',
									'adi-trainer'
								) }
								checked={ dryRun || !! chosen?.dry_run }
								disabled={ chosen?.dry_run }
								onChange={ write( setDryRun ) }
							/>
							{ estimate && <Estimate estimate={ estimate } /> }
							<p>
								<Button
									variant="secondary"
									disabled={ busy || ! chosen }
									onClick={ () =>
										send(
											'/tasks/estimate',
											{ agent, inputs },
											setEstimate
										)
									}
								>
									{ __( 'Estimate the cost', 'adi-trainer' ) }
								</Button>{ ' ' }
								<Button
									variant="primary"
									isBusy={ busy }
									disabled={ busy || ! chosen || !! outcome?.id }
									onClick={ () =>
										send(
											'/tasks',
											{
												agent,
												inputs,
												dry_run: dryRun,
												key: key.current,
											},
											setOutcome
										)
									}
								>
									{ __( 'Give the task', 'adi-trainer' ) }
								</Button>
							</p>
						</div>
					</Panel>
				);
			} }
		</Answered>
	);
}
