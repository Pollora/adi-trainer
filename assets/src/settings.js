import {
	Button,
	CheckboxControl,
	Notice,
	SelectControl,
	TextControl,
} from '@wordpress/components';
import { useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import { post } from './api';
import { settingsChanges, settingsForm } from './format';
import { Failure, Panel } from './parts';

function intro( here, authoring ) {
	if ( ! here ) {
		return __(
			'What you may change on this agent. The rest is decided by the code.',
			'adi-trainer'
		);
	}

	return authoring
		? __(
				'Switch it off here; everything else is changed with “Edit”, below.',
				'adi-trainer'
		  )
		: __(
				'Switch it off here. Changing anything else is locked on this site.',
				'adi-trainer'
		  );
}

/* A field the code keeps, or this person may not change, is shown and disabled. */
export function Settings( { agent, can, reload } ) {
	const [ form, setForm ] = useState( () => settingsForm( agent.settings ) );
	const [ error, setError ] = useState( '' );
	const [ busy, setBusy ] = useState( false );

	const open = ( field ) =>
		can.manageAgents &&
		agent.editable.includes( field ) &&
		( field !== 'budget' || can.manageBudgets );
	const here = agent.origin === 'admin';
	const help = ( field ) => {
		if ( agent.editable.includes( field ) ) {
			return undefined;
		}

		return here
			? __( 'Chosen when it was created.', 'adi-trainer' )
			: __( 'Set by the code.', 'adi-trainer' );
	};
	const set = ( name ) => ( value ) =>
		setForm( ( before ) => ( { ...before, [ name ]: value } ) );

	const send = async ( changes ) => {
		setBusy( true );
		setError( '' );

		try {
			await post( `/agents/${ agent.id }/settings`, changes );
			reload();
		} catch ( failure ) {
			setError( failure.message );
		}

		setBusy( false );
	};

	const changes = settingsChanges( agent.settings, form );
	const changed = ( field ) =>
		field === 'budget'
			? agent.settings.run_micros !== agent.declared.run_micros ||
			  agent.settings.month_micros !== agent.declared.month_micros
			: agent.settings[ field ] !== agent.declared[ field ];
	const overridden = agent.editable.filter(
		( field ) => open( field ) && changed( field )
	);

	const schedules = [
		{ value: '', label: __( 'No schedule', 'adi-trainer' ) },
		...Object.entries( can.schedules ?? {} ).map( ( [ value, label ] ) => ( {
			value,
			label,
		} ) ),
	];

	return (
		<Panel
			title={ __( 'Settings', 'adi-trainer' ) }
			intro={ intro( here, can.authoring ) }
		>
			<div className="adit-form">
				{ error && <Failure>{ error }</Failure> }
				<CheckboxControl
					__nextHasNoMarginBottom
					label={ __( 'Switched on', 'adi-trainer' ) }
					help={ help( 'enabled' ) }
					checked={ form.enabled }
					disabled={ ! open( 'enabled' ) }
					onChange={ set( 'enabled' ) }
				/>
				{ ! here && (
					<>
				<SelectControl
					__next40pxDefaultSize
					label={ __( 'Schedule', 'adi-trainer' ) }
					help={ help( 'schedule' ) }
					value={ form.schedule }
					options={ schedules }
					disabled={ ! open( 'schedule' ) }
					onChange={ set( 'schedule' ) }
				/>
				<SelectControl
					__next40pxDefaultSize
					label={ __( 'Approval', 'adi-trainer' ) }
					help={ help( 'approval' ) }
					value={ form.approval }
					options={ [
						{
							value: 'minimum',
							label: __(
								'For what destroys, publishes or cannot be undone',
								'adi-trainer'
							),
						},
						{
							value: 'writes',
							label: __( 'For every write', 'adi-trainer' ),
						},
					] }
					disabled={ ! open( 'approval' ) }
					onChange={ set( 'approval' ) }
				/>
				<TextControl
					__next40pxDefaultSize
					label={ __( 'Most one run may spend', 'adi-trainer' ) }
					help={
						help( 'budget' ) ??
						__( 'Empty for no cap.', 'adi-trainer' )
					}
					value={ form.run }
					disabled={ ! open( 'budget' ) }
					onChange={ set( 'run' ) }
				/>
				<TextControl
					__next40pxDefaultSize
					label={ __( 'Most a month may spend', 'adi-trainer' ) }
					help={ help( 'budget' ) }
					value={ form.month }
					disabled={ ! open( 'budget' ) }
					onChange={ set( 'month' ) }
				/>
					</>
				) }
				<p>
					<Button
						variant="primary"
						isBusy={ busy }
						disabled={
							busy ||
							! changes ||
							Object.keys( changes ).length === 0
						}
						onClick={ () => send( changes ) }
					>
						{ __( 'Save', 'adi-trainer' ) }
					</Button>{ ' ' }
					{ overridden.length > 0 && (
						<Button
							variant="tertiary"
							disabled={ busy }
							onClick={ () =>
								send(
									Object.fromEntries(
										overridden.map( ( field ) => [
											field,
											null,
										] )
									)
								)
							}
						>
							{ __( 'Back to the code values', 'adi-trainer' ) }
						</Button>
					) }
				</p>
			</div>
		</Panel>
	);
}

/* What was saved for this agent cannot be read, and it does not run until replaced. */
export function Repair( { agent, can, reload } ) {
	const [ error, setError ] = useState( '' );
	const [ busy, setBusy ] = useState( false );

	// The server starts over only for who may change every setting.
	const allowed = can.manageAgents && can.manageBudgets;

	const reset = async () => {
		setBusy( true );
		setError( '' );

		try {
			await post(
				`/agents/${ agent.id }/settings`,
				Object.fromEntries(
					agent.editable.map( ( field ) => [ field, null ] )
				)
			);
			reload();
		} catch ( failure ) {
			setError( failure.message );
		}

		setBusy( false );
	};

	return (
		<Notice status="error" isDismissible={ false }>
			{ error && <Failure>{ error }</Failure> }
			<p>
				{ __(
					'The settings saved for this agent cannot be read: it does not run.',
					'adi-trainer'
				) }
			</p>
			{ allowed && (
				<Button variant="primary" isBusy={ busy } onClick={ reset }>
					{ __( 'Back to the code values', 'adi-trainer' ) }
				</Button>
			) }
		</Notice>
	);
}
