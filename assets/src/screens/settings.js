import {
	Button,
	CheckboxControl,
	Modal,
	SelectControl,
	TextareaControl,
	TextControl,
	ToggleControl,
} from '@wordpress/components';
import { useEffect, useMemo, useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import { post, useRead } from '../api';
import {
	domains,
	erasesMore,
	modelOptions,
	retentionChange,
	retentionForm,
	startOfDay,
} from '../format';
import { kinds, levels } from '../labels';
import { Answered, Badge, Empty, Failure, Panel } from '../parts';
import { EmergencyStop } from '../stop';

const fromCode = () => <Badge>{ __( 'Set in code', 'adi-trainer' ) }</Badge>;

/* Who is concerned by a level or a kind of data. */
function usedBy( agents, field, value ) {
	const names = agents
		.filter( ( agent ) => agent[ field ] === value )
		.map( ( agent ) => agent.label || agent.id );

	return names.length === 0
		? __( 'No agent asks for it today.', 'adi-trainer' )
		: sprintf(
				/* translators: %s: agent names. */
				__( 'Used by: %s.', 'adi-trainer' ),
				names.join( ', ' )
		  );
}

function Level( { tier, data, prices, save, busy } ) {
	const [ title, intro ] = levels()[ tier ];
	const { models, source } = data.tiers[ tier ];
	const locked = source === 'code';
	const asked = data.agents.some( ( agent ) => agent.tier === tier );
	const options = modelOptions( data.providers, models );
	const change = ( next ) => save( { tiers: { [ tier ]: next } } );

	/* A provider that does not answer says nothing about its models. */
	const gone = ( name ) => {
		const [ id, ...rest ] = name.split( '/' );
		const provider = data.providers.find( ( one ) => one.id === id );

		return (
			! provider ||
			( provider.models !== null &&
				! provider.models.some(
					( model ) => model.id === rest.join( '/' )
				) )
		);
	};

	return (
		<div className="adit-row">
			<div className="adit-row__about">
				<h3>
					{ title } { locked && fromCode() }
				</h3>
				<p>{ intro }</p>
				<p>{ usedBy( data.agents, 'tier', tier ) }</p>
			</div>
			<div className="adit-row__choice">
				{ models.length === 0 && (
					<Badge tone={ asked ? 'warn' : 'quiet' }>
						{ asked
							? __( 'No model: agents cannot work', 'adi-trainer' )
							: __( 'Not needed yet', 'adi-trainer' ) }
					</Badge>
				) }
				<ol className="adit-chosen">
					{ models.map( ( name, index ) => (
						<li key={ name }>
							<span>{ name }</span>
							{ index === 0 && models.length > 1 && (
								<Badge tone="accent">
									{ __( 'First choice', 'adi-trainer' ) }
								</Badge>
							) }
							{ gone( name ) && (
								<Badge tone="bad">
									{ __( 'Not offered now', 'adi-trainer' ) }
								</Badge>
							) }
							{ prices[ name ] === null && (
								<a href="admin.php?page=adi-trainer-budgets">
									{ __( 'Give its price', 'adi-trainer' ) }
								</a>
							) }
							{ ! locked && index > 0 && (
								<Button
									variant="tertiary"
									disabled={ busy }
									onClick={ () =>
										change( [
											name,
											...models.filter( ( one ) => one !== name ),
										] )
									}
								>
									{ __( 'Make first', 'adi-trainer' ) }
								</Button>
							) }
							{ ! locked && (
								<Button
									variant="tertiary"
									isDestructive
									disabled={ busy }
									onClick={ () =>
										change( models.filter( ( one ) => one !== name ) )
									}
								>
									{ __( 'Remove', 'adi-trainer' ) }
								</Button>
							) }
						</li>
					) ) }
				</ol>
				{ ! locked && options.length > 0 && (
					<SelectControl
						__next40pxDefaultSize
						__nextHasNoMarginBottom
						label={ sprintf(
							/* translators: %s: the level. */
							__( 'Add a model to “%s”', 'adi-trainer' ),
							title
						) }
						value=""
						disabled={ busy }
						options={ [
							{ value: '', label: __( 'Choose…', 'adi-trainer' ) },
							...options,
						] }
						onChange={ ( name ) => name && change( [ ...models, name ] ) }
					/>
				) }
			</div>
		</div>
	);
}

function Models( { data, prices, can, save, busy } ) {
	const silent = data.providers.filter( ( one ) => one.models === null );

	return (
		<Panel
			title={ __( 'Which AI models to use', 'adi-trainer' ) }
			intro={ __(
				'Agents ask for a level, not for a model. Choose one model or more for each level: the next one is tried when the first fails. Each model also needs a price, or it is never used.',
				'adi-trainer'
			) }
		>
			{ data.providers.length === 0 && (
				<Empty
					icon="plug"
					title={ __( 'No AI provider answers', 'adi-trainer' ) }
				>
					<p>
						{ __(
							'Connect the company whose AI you want to use; its models then appear here. If you already did, check its key.',
							'adi-trainer'
						) }
					</p>
					{ can.connectorsUrl && (
						<Button variant="primary" href={ can.connectorsUrl }>
							{ __( 'Open the connectors', 'adi-trainer' ) }
						</Button>
					) }
				</Empty>
			) }
			{ silent.length > 0 && (
				<Failure>
					{ sprintf(
						/* translators: %s: provider names. */
						__(
							'%s does not answer: its models cannot be listed for now. Check its key, then reload.',
							'adi-trainer'
						),
						silent.map( ( one ) => one.name ).join( ', ' )
					) }
				</Failure>
			) }
			{ Object.keys( levels() ).map( ( tier ) => (
				<Level
					key={ tier }
					tier={ tier }
					data={ data }
					prices={ prices }
					save={ save }
					busy={ busy }
				/>
			) ) }
		</Panel>
	);
}

function Kind( { kind, data, save, busy } ) {
	const [ title, intro ] = kinds()[ kind ];
	const { providers, source } = data.sensitivities[ kind ];
	const locked = source === 'code';
	const personal = kind === 'personal';
	const any = providers === null && ! personal;
	const connected = data.providers.map( ( one ) => one.id );
	/* A saved provider that is no longer connected is still shown, to be seen. */
	const ids = [ ...new Set( [ ...connected, ...( providers ?? [] ) ] ) ];
	const name = ( id ) =>
		data.providers.find( ( one ) => one.id === id )?.name ?? id;
	const change = ( next ) => save( { providers: { [ kind ]: next } } );

	return (
		<div className="adit-row">
			<div className="adit-row__about">
				<h3>
					{ title } { locked && fromCode() }
				</h3>
				<p>{ intro }</p>
				<p>{ usedBy( data.agents, 'sensitivity', kind ) }</p>
			</div>
			<div className="adit-row__choice">
				{ ! personal && (
					<ToggleControl
						__nextHasNoMarginBottom
						label={ __( 'Any connected provider', 'adi-trainer' ) }
						checked={ any }
						disabled={ locked || busy }
						onChange={ ( on ) => change( on ? null : connected ) }
					/>
				) }
				{ ! any &&
					ids.map( ( id ) => (
						<CheckboxControl
							key={ id }
							__nextHasNoMarginBottom
							label={ name( id ) }
							checked={ ( providers ?? [] ).includes( id ) }
							disabled={ locked || busy }
							onChange={ ( on ) =>
								change(
									on
										? [ ...( providers ?? [] ), id ]
										: providers.filter( ( one ) => one !== id )
								)
							}
						/>
					) ) }
				{ ! any && ( providers ?? [] ).length === 0 && (
					<Badge tone={ personal ? 'quiet' : 'warn' }>
						{ __( 'Sent to no provider', 'adi-trainer' ) }
					</Badge>
				) }
			</div>
		</div>
	);
}

function Kinds( { data, save, busy } ) {
	return (
		<Panel
			title={ __( 'Where your data may go', 'adi-trainer' ) }
			intro={ __(
				'Each agent says how sensitive the data it works on is. Choose which providers may receive each kind.',
				'adi-trainer'
			) }
		>
			{ Object.keys( kinds() ).map( ( kind ) => (
				<Kind
					key={ kind }
					kind={ kind }
					data={ data }
					save={ save }
					busy={ busy }
				/>
			) ) }
		</Panel>
	);
}

function Retention( { retention, save, busy } ) {
	const [ form, setForm ] = useState( () => retentionForm( retention ) );
	const [ asking, setAsking ] = useState( false );
	const locked = retention.source === 'code';
	const change = retentionChange( retention, form );
	const send = () => {
		setAsking( false );
		save( { retention: change } );
	};
	const field = ( name, label, help ) => (
		<TextControl
			__next40pxDefaultSize
			__nextHasNoMarginBottom
			type="number"
			min={ name === 'pending_days' ? 1 : 0 }
			max={ 3650 }
			label={ label }
			help={ help }
			value={ form[ name ] }
			disabled={ locked }
			onChange={ ( value ) => setForm( { ...form, [ name ]: value } ) }
		/>
	);

	return (
		<Panel
			title={ __( 'What is kept, and for how long', 'adi-trainer' ) }
			intro={ __(
				'What an agent read and wrote is erased after a while. Who did what, when and at what cost is always kept.',
				'adi-trainer'
			) }
			actions={ locked && fromCode() }
		>
			<div className="adit-form">
				{ field(
					'days',
					__( 'Days the content of a run is kept', 'adi-trainer' )
				) }
				{ field(
					'changeset_days',
					__( 'Days a change can be undone', 'adi-trainer' )
				) }
				{ field(
					'pending_days',
					__( 'Days a proposed change can be applied', 'adi-trainer' )
				) }
				<ToggleControl
					__nextHasNoMarginBottom
					label={ __( 'Keep no content at all', 'adi-trainer' ) }
					help={ __(
						'For a site that handles personal data: content is erased as soon as a run ends, and nothing can be undone.',
						'adi-trainer'
					) }
					checked={ form.redacted }
					disabled={ locked }
					onChange={ ( redacted ) => setForm( { ...form, redacted } ) }
				/>
				{ ! locked && (
					<div>
						<Button
							variant="primary"
							isBusy={ busy }
							disabled={ busy || ! change }
							onClick={ () =>
								erasesMore( retention, change ) ? setAsking( true ) : send()
							}
						>
							{ __( 'Save', 'adi-trainer' ) }
						</Button>
					</div>
				) }
			</div>
			{ asking && (
				<Modal
					title={ __( 'Erase more?', 'adi-trainer' ) }
					onRequestClose={ () => setAsking( false ) }
				>
					<p>
						{ __(
							'At the next cleanup, what past runs hold beyond these limits is erased for good, and those runs can no longer be undone.',
							'adi-trainer'
						) }
					</p>
					<Button variant="primary" isDestructive onClick={ send }>
						{ __( 'Save and erase', 'adi-trainer' ) }
					</Button>{ ' ' }
					<Button variant="tertiary" onClick={ () => setAsking( false ) }>
						{ __( 'Leave it', 'adi-trainer' ) }
					</Button>
				</Modal>
			) }
		</Panel>
	);
}

function Links( { saved, save, busy } ) {
	const [ typed, setTyped ] = useState( () => saved.join( '\n' ) );
	const next = domains( typed );

	return (
		<Panel
			title={ __( 'Where agents may link to', 'adi-trainer' ) }
			intro={ __(
				'A link can carry data out. What an agent writes loses the links it was not given, except those to your site and to the domains listed here.',
				'adi-trainer'
			) }
		>
			<div className="adit-form">
				<TextareaControl
					__nextHasNoMarginBottom
					label={ __( 'Other allowed domains', 'adi-trainer' ) }
					help={ __(
						'One a line, such as example.com. Its subdomains are allowed too.',
						'adi-trainer'
					) }
					value={ typed }
					onChange={ setTyped }
				/>
				<div>
					<Button
						variant="primary"
						isBusy={ busy }
						disabled={ busy || next.join() === saved.join() }
						onClick={ () => save( { link_domains: next } ) }
					>
						{ __( 'Save', 'adi-trainer' ) }
					</Button>
				</div>
			</div>
		</Panel>
	);
}

function Choices( { can } ) {
	const settings = useRead( '/settings' );
	/* Only who sees the prices can be told that one is missing. */
	const budgets = useRead( can.manageBudgets ? '/budgets' : null );
	const [ busy, setBusy ] = useState( false );
	const [ error, setError ] = useState( '' );
	const [ saved, setSaved ] = useState( 0 );
	const [ confirmed, setConfirmed ] = useState( false );

	useEffect( () => {
		setConfirmed( saved > 0 );
		const hide = setTimeout( () => setConfirmed( false ), 4000 );

		return () => clearTimeout( hide );
	}, [ saved ] );

	const save = async ( data ) => {
		setBusy( true );
		setError( '' );

		try {
			// Lists are sent whole: the next change must start from what was saved.
			settings.replace( await post( '/settings', data ) );
			setSaved( ( count ) => count + 1 );
			budgets.reload();
		} catch ( failure ) {
			setError( failure.message );
		}

		setBusy( false );
	};

	const prices = Object.fromEntries(
		( budgets.data?.models ?? [] ).map( ( row ) => [ row.model, row.price ] )
	);

	return (
		<Answered read={ settings }>
			{ ( data ) => (
				<>
					{ error && <Failure>{ error }</Failure> }
					{ data.unreadable ? (
						<Panel
							tone="bad"
							title={ __(
								'The saved settings cannot be read',
								'adi-trainer'
							) }
							intro={ __(
								'To be safe, no model is used and nothing is erased. Starting over removes the models, the providers and the retention saved here, “keep no content” included.',
								'adi-trainer'
							) }
						>
							<Button
								variant="primary"
								isBusy={ busy }
								disabled={ busy }
								onClick={ () => save( { start_over: true } ) }
							>
								{ __( 'Start over', 'adi-trainer' ) }
							</Button>
						</Panel>
					) : (
						<>
							<Models
								data={ data }
								prices={ prices }
								can={ can }
								save={ save }
								busy={ busy }
							/>
							<Kinds data={ data } save={ save } busy={ busy } />
							<Links
								key={ `links-${ data.link_domains.join() }` }
								saved={ data.link_domains }
								save={ save }
								busy={ busy }
							/>
							<Retention
								key={ JSON.stringify( data.retention ) }
								retention={ data.retention }
								save={ save }
								busy={ busy }
							/>
						</>
					) }
					<div className="adit-toast" role="status">
						{ confirmed && <span>{ __( 'Saved', 'adi-trainer' ) }</span> }
					</div>
				</>
			) }
		</Answered>
	);
}

function Stop() {
	// Read once, so that the question does not change at each render.
	const since = useMemo( () => startOfDay(), [] );
	const status = useRead( `/status?since=${ encodeURIComponent( since ) }` );

	return (
		<Answered read={ status }>
			{ ( site ) => (
				<EmergencyStop stopped={ site.stopped } onChange={ status.reload } />
			) }
		</Answered>
	);
}

export function Settings( { can } ) {
	return (
		<>
			{ can.killSwitch && <Stop /> }
			<Choices can={ can } />
		</>
	);
}
