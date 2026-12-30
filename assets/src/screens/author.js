import {
	Button,
	CheckboxControl,
	Modal,
	RadioControl,
	SelectControl,
	TextControl,
	TextareaControl,
} from '@wordpress/components';
import { useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import apiFetch from '@wordpress/api-fetch';
import { post, useRead } from '../api';
import { agentDraft, agentForm } from '../format';
import { kinds, levels } from '../labels';
import { Answered, Badge, Empty, Failure, Panel } from '../parts';

const abilitySnippet = `wp_register_ability('my-site/summarise', [
    // label, description, category, callbacks…
    'meta' => [
        'available_to_admin' => true,
        'agent_capabilities' => ['edit_posts'],
        'annotations' => ['readonly' => false],
    ],
]);`;

const lockSnippet = `// wp-config.php
define('ADI_ADMIN_AUTHORING', true);`;

/* Starting points: what they may do is left to tick, as it depends on the site. */
const templates = () => [
	{
		label: __( 'Page summaries', 'adi-trainer' ),
		instructions: __(
			'You write short summaries of our pages.\n\nWrite in the language of the page, in two sentences, for a visitor who has never heard of us. Never invent a fact that is not in the page. If a page is empty, say so and change nothing.',
			'adi-trainer'
		),
		tier: 'small',
		sensitivity: 'public',
	},
	{
		label: __( 'Proofreader', 'adi-trainer' ),
		instructions: __(
			'You proofread our content.\n\nCorrect spelling, grammar and punctuation, in the language of the text. Keep the meaning, the tone and the formatting. Never rewrite a sentence that is already correct. List what you changed.',
			'adi-trainer'
		),
		tier: 'standard',
		sensitivity: 'internal',
	},
	{
		label: __( 'Content ideas', 'adi-trainer' ),
		instructions: __(
			'You suggest subjects for new articles.\n\nRead what is already published, then propose five subjects we have not covered, each with a title and one sentence on why it would help our visitors. Do not write the articles.',
			'adi-trainer'
		),
		tier: 'standard',
		sensitivity: 'public',
	},
];

const missingWords = () => ( {
	label: __( 'a name', 'adi-trainer' ),
	instructions: __( 'its job', 'adi-trainer' ),
	abilities: __( 'at least one thing it may do', 'adi-trainer' ),
	month: __( 'a monthly limit', 'adi-trainer' ),
	run: __(
		'a limit per task that is not above the monthly one',
		'adi-trainer'
	),
} );

const choices = ( words ) =>
	Object.entries( words ).map( ( [ value, [ label, intro ] ] ) => ( {
		value,
		label: `${ label } — ${ intro }`,
	} ) );

/* What a developer must do before anything can be created here. */
export function NotYet( { allowed } ) {
	return (
		<Panel>
			<Empty
				icon="agent"
				title={
					allowed
						? __( 'Nothing an agent may do yet', 'adi-trainer' )
						: __(
								'Creating agents is locked on this site',
								'adi-trainer'
						  )
				}
			>
				<p>
					{ allowed
						? __(
								'Your developer chooses what agents created here may do. Until then, there is nothing to give them.',
								'adi-trainer'
						  )
						: __(
								'On a live site, agents come from its code, so that they are reviewed first. Create them on a test site and hand them to your developer, or have the lock lifted.',
								'adi-trainer'
						  ) }
				</p>
				<details>
					<summary>{ __( 'For your developer', 'adi-trainer' ) }</summary>
					<pre>{ allowed ? abilitySnippet : lockSnippet }</pre>
				</details>
			</Empty>
		</Panel>
	);
}

function Form( { agent, authoring, models, can, done } ) {
	const [ form, setForm ] = useState( () => agentForm( agent ) );
	const [ error, setError ] = useState( '' );
	const [ busy, setBusy ] = useState( false );
	const { draft, missing } = agentDraft(
		form,
		authoring.abilities,
		can.manageBudgets
	);
	const set = ( name ) => ( value ) =>
		setForm( ( before ) => ( { ...before, [ name ]: value } ) );
	const gone = form.abilities.filter(
		( name ) => ! authoring.abilities.some( ( one ) => one.name === name )
	);

	const save = async () => {
		setBusy( true );
		setError( '' );

		try {
			const saved = await post(
				`/authoring/agents${ agent ? `/${ agent.id }` : '' }`,
				draft
			);
			done( saved.id );
		} catch ( failure ) {
			setError( failure.message );
			setBusy( false );
		}
	};

	const start = ( template ) =>
		setForm( ( before ) => ( {
			...before,
			label: template.label,
			instructions: template.instructions,
			tier: template.tier,
			sensitivity: template.sensitivity,
		} ) );

	return (
		<>
			{ ! agent && ! form.instructions && (
				<Panel
					title={ __( 'Start from a template', 'adi-trainer' ) }
					intro={ __(
						'Pick the closest one and adapt it, or fill in the form below from scratch.',
						'adi-trainer'
					) }
				>
					<p className="adit-actions">
						{ templates().map( ( template ) => (
							<Button
								key={ template.label }
								variant="secondary"
								onClick={ () => start( template ) }
							>
								{ template.label }
							</Button>
						) ) }
					</p>
				</Panel>
			) }
			<Panel
				title={ __( '1. Its job', 'adi-trainer' ) }
				intro={ __(
					'Explain it as you would to a new colleague: what to do, in which tone, and what never to do.',
					'adi-trainer'
				) }
			>
				<div className="adit-form">
					<TextControl
						__next40pxDefaultSize
						__nextHasNoMarginBottom
						label={ __( 'Name', 'adi-trainer' ) }
						placeholder={ __( 'Page summaries', 'adi-trainer' ) }
						maxLength={ 100 }
						value={ form.label }
						onChange={ set( 'label' ) }
					/>
					<TextareaControl
						__nextHasNoMarginBottom
						label={ __( 'What it must do', 'adi-trainer' ) }
						rows={ 8 }
						maxLength={ 20000 }
						value={ form.instructions }
						onChange={ set( 'instructions' ) }
					/>
				</div>
			</Panel>

			<Panel
				title={ __( '2. What it may do', 'adi-trainer' ) }
				intro={ __(
					'Tick only what the job needs. It cannot do anything else, and whatever changes your site waits for your approval.',
					'adi-trainer'
				) }
			>
				{ authoring.abilities.map( ( ability ) => (
					<div className="adit-row" key={ ability.name }>
						<div className="adit-row__about">
							<CheckboxControl
								__nextHasNoMarginBottom
								label={ ability.label }
								help={ ability.description }
								checked={ form.abilities.includes( ability.name ) }
								onChange={ ( on ) =>
									set( 'abilities' )(
										on
											? [ ...form.abilities, ability.name ]
											: form.abilities.filter(
													( one ) => one !== ability.name
											  )
									)
								}
							/>
						</div>
						<Badge tone={ ability.writes ? 'warn' : 'ok' }>
							{ ability.writes
								? __( 'Changes things: asks you first', 'adi-trainer' )
								: __( 'Only reads', 'adi-trainer' ) }
						</Badge>
					</div>
				) ) }
				{ gone.length > 0 && (
					<p className="adit-muted">
						{ sprintf(
							/* translators: %s: ability names. */
							__(
								'No longer offered, and removed when you save: %s.',
								'adi-trainer'
							),
							gone.join( ', ' )
						) }
					</p>
				) }
			</Panel>

			<Panel title={ __( '3. How it thinks, and on what', 'adi-trainer' ) }>
				<div className="adit-form">
					<RadioControl
						label={ __( 'Level of the AI model', 'adi-trainer' ) }
						selected={ form.tier }
						options={ choices( levels() ) }
						onChange={ set( 'tier' ) }
					/>
					{ models && models[ form.tier ].models.length === 0 && (
						<p>
							<Badge tone="warn">
								{ __(
									'No model chosen for this level yet',
									'adi-trainer'
								) }
							</Badge>{ ' ' }
							<a href="admin.php?page=adi-trainer-settings">
								{ __( 'Choose the models', 'adi-trainer' ) }
							</a>
						</p>
					) }
					<RadioControl
						label={ __( 'The data it works on', 'adi-trainer' ) }
						selected={ form.sensitivity }
						options={ choices( kinds() ) }
						onChange={ set( 'sensitivity' ) }
					/>
				</div>
			</Panel>

			<Panel title={ __( '4. Its limits, and when it works', 'adi-trainer' ) }>
				<div className="adit-form">
					{ can.manageBudgets ? (
						<>
							<TextControl
								__next40pxDefaultSize
								__nextHasNoMarginBottom
								inputMode="decimal"
								label={ __( 'Most it may spend in a month', 'adi-trainer' ) }
								help={ __(
									'In the currency of your provider. At this amount it stops.',
									'adi-trainer'
								) }
								value={ form.month }
								onChange={ set( 'month' ) }
							/>
							<TextControl
								__next40pxDefaultSize
								__nextHasNoMarginBottom
								inputMode="decimal"
								label={ __( 'Most one task may spend', 'adi-trainer' ) }
								help={ __( 'Optional.', 'adi-trainer' ) }
								value={ form.run }
								onChange={ set( 'run' ) }
							/>
						</>
					) : (
						<p>
							{ __(
								'You may not set budgets: the agent will be able to spend nothing until someone who manages both agents and budgets edits it and gives it a limit.',
								'adi-trainer'
							) }
						</p>
					) }
					<SelectControl
						__next40pxDefaultSize
						__nextHasNoMarginBottom
						label={ __( 'Also starts on its own', 'adi-trainer' ) }
						value={ form.schedule }
						options={ [
							{
								value: '',
								label: __( 'No: only when asked', 'adi-trainer' ),
							},
							...Object.entries( can.schedules ?? {} ).map(
								( [ value, label ] ) => ( { value, label } )
							),
						] }
						onChange={ set( 'schedule' ) }
					/>
				</div>
			</Panel>

			{ error && <Failure>{ error }</Failure> }
			{ missing.length > 0 && (
				<p className="adit-muted" role="status">
					{ sprintf(
						/* translators: %s: what is missing. */
						__( 'Still needed: %s.', 'adi-trainer' ),
						missing.map( ( one ) => missingWords()[ one ] ).join( ', ' )
					) }
				</p>
			) }
			<p className="adit-actions">
				<Button
					variant="primary"
					isBusy={ busy }
					disabled={ busy || missing.length > 0 }
					onClick={ save }
				>
					{ agent
						? __( 'Save the agent', 'adi-trainer' )
						: __( 'Create the agent', 'adi-trainer' ) }
				</Button>
				<Button variant="tertiary" href={ agent ? `#${ agent.id }` : '#' }>
					{ __( 'Cancel', 'adi-trainer' ) }
				</Button>
			</p>
		</>
	);
}

/* Creates an agent, or changes the one of this id. */
export function Author( { id, can, done } ) {
	const authoring = useRead( '/authoring' );
	const agent = useRead( id ? `/authoring/agents/${ id }` : null );
	const settings = useRead( '/settings' );

	return (
		<>
			<p>
				<a href={ id ? `#${ id }` : '#' }>
					{ __( '← Back', 'adi-trainer' ) }
				</a>
			</p>
			<Answered read={ authoring }>
				{ ( offer ) => {
					if ( ! offer.allowed || offer.abilities.length === 0 ) {
						return <NotYet allowed={ offer.allowed } />;
					}

					const form = ( saved ) => (
						<Form
							key={ saved?.id ?? 'new' }
							agent={ saved }
							authoring={ offer }
							models={ settings.data?.tiers }
							can={ can }
							done={ done }
						/>
					);

					return id ? (
						<Answered read={ agent }>{ form }</Answered>
					) : (
						form()
					);
				} }
			</Answered>
		</>
	);
}

/* What can be done with an agent created here: change it, take it to the code, remove it. */
export function Authored( { agent, deleted } ) {
	const kept = useRead( `/authoring/agents/${ agent.id }` );
	const offer = useRead( '/authoring' );
	const [ asking, setAsking ] = useState( false );
	const [ copied, setCopied ] = useState( false );
	const [ error, setError ] = useState( '' );

	const remove = async () => {
		setAsking( false );

		try {
			await apiFetch( {
				path: `/adi/v1/authoring/agents/${ agent.id }`,
				method: 'DELETE',
			} );
			deleted();
		} catch ( failure ) {
			setError( failure.message );
		}
	};

	return (
		<Panel
			title={ __( 'Created here', 'adi-trainer' ) }
			intro={ __(
				'This agent was made in this admin. Everything it changes waits for your approval.',
				'adi-trainer'
			) }
		>
			{ error && <Failure>{ error }</Failure> }
			<p className="adit-actions">
				{ offer.data?.allowed && (
					<Button variant="secondary" href={ `#/edit/${ agent.id }` }>
						{ __( 'Edit', 'adi-trainer' ) }
					</Button>
				) }
				<Button variant="tertiary" isDestructive onClick={ () => setAsking( true ) }>
					{ __( 'Delete', 'adi-trainer' ) }
				</Button>
			</p>
			<Answered read={ kept }>
				{ ( saved ) => (
					<details>
						<summary>
							{ __(
								'Hand it to your developer (export as code)',
								'adi-trainer'
							) }
						</summary>
						<p className="adit-muted">
							{ __(
								'Once this is in the code of the site, the code version replaces this one.',
								'adi-trainer'
							) }
						</p>
						<pre className="adit-code">{ saved.php }</pre>
						<Button
							variant="secondary"
							onClick={ () =>
								window.navigator.clipboard
									?.writeText( saved.php )
									.then( () => setCopied( true ) )
							}
						>
							{ copied
								? __( 'Copied', 'adi-trainer' )
								: __( 'Copy', 'adi-trainer' ) }
						</Button>
					</details>
				) }
			</Answered>
			{ asking && (
				<Modal
					title={ __( 'Delete this agent?', 'adi-trainer' ) }
					onRequestClose={ () => setAsking( false ) }
				>
					<p>
						{ __(
							'Its waiting tasks are cancelled and its rights taken back. What it already did stays in the journal. This cannot be undone.',
							'adi-trainer'
						) }
					</p>
					<Button variant="primary" isDestructive onClick={ remove }>
						{ __( 'Delete the agent', 'adi-trainer' ) }
					</Button>{ ' ' }
					<Button variant="tertiary" onClick={ () => setAsking( false ) }>
						{ __( 'Keep it', 'adi-trainer' ) }
					</Button>
				</Modal>
			) }
		</Panel>
	);
}

/* The top of the list: create one, and the copies the code has replaced. */
export function Offer( { reload } ) {
	const authoring = useRead( '/authoring' );
	const [ error, setError ] = useState( '' );

	if ( ! authoring.data ) {
		return authoring.error ? <Failure>{ authoring.error }</Failure> : null;
	}

	const { allowed, shadowed } = authoring.data;

	const remove = async ( id ) => {
		try {
			await apiFetch( {
				path: `/adi/v1/authoring/agents/${ id }`,
				method: 'DELETE',
			} );
			authoring.reload();
			reload();
		} catch ( failure ) {
			setError( failure.message );
		}
	};

	return (
		<>
			{ error && <Failure>{ error }</Failure> }
			{ shadowed.map( ( id ) => (
				<p className="adit-actions" key={ id }>
					{ sprintf(
						/* translators: %s: agent id. */
						__(
							'“%s” is now declared in the code: the copy made here is no longer used.',
							'adi-trainer'
						),
						id
					) }
					<Button variant="secondary" onClick={ () => remove( id ) }>
						{ __( 'Remove the copy', 'adi-trainer' ) }
					</Button>
				</p>
			) ) }
			{ allowed && (
				<p>
					<Button variant="primary" href="#/new">
						{ __( 'Create an agent', 'adi-trainer' ) }
					</Button>
				</p>
			) }
		</>
	);
}
