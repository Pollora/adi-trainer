import { Button, TextControl } from '@wordpress/components';
import { useEffect, useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import { post, useRead } from '../api';
import {
	budgetUse,
	delegatedChange,
	money,
	priceChange,
	siteChanges,
} from '../format';
import { Answered, Badge, Empty, Failure, Meter, Panel } from '../parts';

const amount = ( value ) => ( value === null ? '' : String( value / 1e6 ) );

/* Sends a change and reads the budgets again. */
function useSave( reload ) {
	const [ busy, setBusy ] = useState( false );
	const [ error, setError ] = useState( '' );

	const save = async ( data ) => {
		setBusy( true );
		setError( '' );

		try {
			await post( '/budgets', data );
			reload();
		} catch ( failure ) {
			setError( failure.message );
		}

		setBusy( false );
	};

	return { busy, error, save };
}

function Month( { data } ) {
	const use = budgetUse( data.site, data.alert_percent );
	const cap = data.site.cap_micros;

	let title = sprintf(
		/* translators: %s: an amount. */
		__( '%s spent this month', 'adi-trainer' ),
		money( data.site.spent_micros )
	);
	let detail = __(
		'No monthly budget is set: only the limits of each agent apply.',
		'adi-trainer'
	);

	if ( cap !== null ) {
		detail = sprintf(
			/* translators: 1: amount spent, 2: monthly budget, 3: amount set aside, 4: amount left. */
			__(
				'Spent: %1$s of %2$s. Held for calls in progress: %3$s. Left: %4$s.',
				'adi-trainer'
			),
			money( data.site.spent_micros ),
			money( cap ),
			money( data.site.reserved_micros ),
			money( Math.max( 0, cap - use.used ) )
		);

		if ( use.share >= 1 ) {
			title = __( 'The budget of the month is used up', 'adi-trainer' );
		}
	}

	return (
		<section className="adit-hero">
			<div className="adit-hero__main">
				<h2>{ title }</h2>
				<p>{ detail }</p>
				<Meter
					share={ use.share }
					near={ use.near }
					label={ __( 'Monthly budget used', 'adi-trainer' ) }
				/>
			</div>
		</section>
	);
}

function Site( { data, reload } ) {
	const locked = data.site.source === 'code';
	const [ cap, setCap ] = useState( () => amount( data.site.cap_micros ) );
	const [ alert, setAlert ] = useState( () => String( data.alert_percent ) );
	const { busy, error, save } = useSave( reload );
	const changes = siteChanges( data, cap, alert );

	return (
		<Panel
			title={ __( 'Monthly budget', 'adi-trainer' ) }
			intro={ __(
				'The most all agents together may spend in a month. Once it is reached, no agent calls a model until the next month.',
				'adi-trainer'
			) }
		>
			{ error && <Failure>{ error }</Failure> }
			<div className="adit-form">
				<TextControl
					__next40pxDefaultSize
					__nextHasNoMarginBottom
					label={ __( 'Budget of a month', 'adi-trainer' ) }
					help={
						locked
							? __(
									'Set by the code of the site: a developer changes it.',
									'adi-trainer'
							  )
							: __(
									'In the currency of your prices. Leave empty for no limit; 0 stops every agent.',
									'adi-trainer'
							  )
					}
					value={ cap }
					disabled={ locked }
					onChange={ setCap }
				/>
				<TextControl
					__next40pxDefaultSize
					__nextHasNoMarginBottom
					type="number"
					min={ 1 }
					max={ 100 }
					label={ __( 'Warn from (% of a budget)', 'adi-trainer' ) }
					help={ __(
						'Shown on these screens, and e-mailed once a month to the address of the site administrator.',
						'adi-trainer'
					) }
					value={ alert }
					onChange={ setAlert }
				/>
				<div>
					<Button
						variant="primary"
						isBusy={ busy }
						disabled={
							busy || ! changes || Object.keys( changes ).length === 0
						}
						onClick={ () => save( changes ) }
					>
						{ __( 'Save', 'adi-trainer' ) }
					</Button>
				</div>
			</div>
		</Panel>
	);
}

function Delegated( { data, reload } ) {
	const [ cap, setCap ] = useState( () => amount( data.delegated.cap_micros ) );
	const { busy, error, save } = useSave( reload );
	const change = delegatedChange( data, cap );

	return (
		<Panel
			title={ __( 'Work asked by outside assistants', 'adi-trainer' ) }
			intro={ sprintf(
				/* translators: %s: an amount. */
				__(
					'What an assistant connected to the site, such as Claude through MCP Connector, asks agents to do. It counts in the budgets above, and can be held to a smaller one of its own. Spent this month: %s.',
					'adi-trainer'
				),
				money( data.delegated.spent_micros )
			) }
		>
			{ error && <Failure>{ error }</Failure> }
			<div className="adit-form">
				<TextControl
					__next40pxDefaultSize
					__nextHasNoMarginBottom
					label={ __( 'Budget of a month for them', 'adi-trainer' ) }
					help={ __(
						'Leave empty for no limit of their own; 0 refuses them any spending.',
						'adi-trainer'
					) }
					value={ cap }
					onChange={ setCap }
				/>
				<div>
					<Button
						variant="primary"
						isBusy={ busy }
						disabled={ busy || ! change }
						onClick={ () => save( change ) }
					>
						{ __( 'Save', 'adi-trainer' ) }
					</Button>
				</div>
			</div>
		</Panel>
	);
}

function source( row ) {
	if ( row.source === 'code' ) {
		return <Badge>{ __( 'Set in code', 'adi-trainer' ) }</Badge>;
	}

	return row.price ? (
		<Badge tone="ok">{ __( 'Saved here', 'adi-trainer' ) }</Badge>
	) : (
		<Badge tone="bad">{ __( 'Missing: never used', 'adi-trainer' ) }</Badge>
	);
}

function Price( { row, reload } ) {
	const [ form, setForm ] = useState( () => ( {
		input: amount( row.price?.input_micros ?? null ),
		output: amount( row.price?.output_micros ?? null ),
		cached: amount( row.price?.cached_input_micros ?? null ),
	} ) );
	const { busy, error, save } = useSave( reload );
	const locked = row.source === 'code';
	const change = priceChange( row, form );

	const field = ( name, label ) => (
		<TextControl
			__next40pxDefaultSize
			__nextHasNoMarginBottom
			hideLabelFromVision
			label={ sprintf( '%s — %s', row.model, label ) }
			value={ form[ name ] }
			disabled={ locked }
			onChange={ ( value ) => setForm( { ...form, [ name ]: value } ) }
		/>
	);

	return (
		<tr>
			<th>
				{ row.model }
				<br />
				{ source( row ) }
				{ error && <Failure>{ error }</Failure> }
			</th>
			<td>{ field( 'input', __( 'Input', 'adi-trainer' ) ) }</td>
			<td>{ field( 'output', __( 'Output', 'adi-trainer' ) ) }</td>
			<td>{ field( 'cached', __( 'Cached input', 'adi-trainer' ) ) }</td>
			<td>
				{ ! locked && (
					<div className="adit-actions">
						<Button
							variant="primary"
							isBusy={ busy }
							disabled={ busy || ! change }
							onClick={ () => save( { prices: [ change ] } ) }
						>
							{ __( 'Save', 'adi-trainer' ) }
						</Button>
						{ row.source === 'admin' && (
							<Button
								variant="tertiary"
								isDestructive
								disabled={ busy }
								onClick={ () =>
									save( {
										prices: [ { model: row.model, remove: true } ],
									} )
								}
							>
								{ __( 'Remove', 'adi-trainer' ) }
							</Button>
						) }
					</div>
				) }
			</td>
		</tr>
	);
}

function Prices( { data, reload } ) {
	return (
		<Panel
			title={ __( 'What the models cost', 'adi-trainer' ) }
			intro={ __(
				'Copy the prices from the pricing page of your provider: they are given for a million tokens (pieces of text). Input is what the agent reads, output what it writes. A price of 0 means nothing is counted.',
				'adi-trainer'
			) }
		>
			{ data.models.length === 0 ? (
				<Empty
					icon="price"
					title={ __( 'No model is chosen yet', 'adi-trainer' ) }
				>
					<p>
						{ __(
							'Choose the models in Settings: they then appear here to be priced.',
							'adi-trainer'
						) }
					</p>
				</Empty>
			) : (
				<div className="adit-scroll">
					<table className="widefat">
						<thead>
							<tr>
								<th>{ __( 'Model', 'adi-trainer' ) }</th>
								<th>{ __( 'Input', 'adi-trainer' ) }</th>
								<th>{ __( 'Output', 'adi-trainer' ) }</th>
								<th>{ __( 'Cached input', 'adi-trainer' ) }</th>
								<th>
									<span className="screen-reader-text">
										{ __( 'Actions', 'adi-trainer' ) }
									</span>
								</th>
							</tr>
						</thead>
						<tbody>
							{ data.models.map( ( row ) => (
								<Price
									key={ JSON.stringify( row ) }
									row={ row }
									reload={ reload }
								/>
							) ) }
						</tbody>
					</table>
				</div>
			) }
		</Panel>
	);
}

function Agents( { data } ) {
	return (
		<Panel
			title={ __( 'By agent', 'adi-trainer' ) }
			intro={ __(
				'What each agent spent this month. Its own limits are changed on its page: by editing an agent created here, or when the code allows it.',
				'adi-trainer'
			) }
		>
			{ data.agents.length === 0 ? (
				<Empty icon="agent" title={ __( 'No agent yet', 'adi-trainer' ) } />
			) : (
				<div className="adit-scroll">
					<table className="widefat">
						<thead>
							<tr>
								<th>{ __( 'Agent', 'adi-trainer' ) }</th>
								<th>{ __( 'Spent this month', 'adi-trainer' ) }</th>
								<th>{ __( 'Its monthly limit', 'adi-trainer' ) }</th>
							</tr>
						</thead>
						<tbody>
							{ data.agents.map( ( agent ) => {
								const use = budgetUse(
									agent.month,
									data.alert_percent
								);
								let limit = __( 'None', 'adi-trainer' );

								if ( ! agent.valid ) {
									limit = __( 'Declared wrong', 'adi-trainer' );
								} else if ( agent.month.cap_micros !== null ) {
									limit = money( agent.month.cap_micros );
								}

								return (
									<tr key={ agent.id }>
										<th>
											<a
												href={ `admin.php?page=adi-trainer-agents#${ agent.id }` }
											>
												{ agent.label || agent.id }
											</a>
										</th>
										<td>
											{ money( use.used ) }
											<Meter
												share={ use.share }
												near={ use.near }
												label={ agent.label || agent.id }
											/>
										</td>
										<td>{ limit }</td>
									</tr>
								);
							} ) }
						</tbody>
					</table>
				</div>
			) }
		</Panel>
	);
}

/* What was saved cannot be read: nothing is spent until it is replaced. */
function Unreadable( { reload } ) {
	const { busy, error, save } = useSave( reload );

	return (
		<Panel
			tone="bad"
			title={ __( 'The saved budgets cannot be read', 'adi-trainer' ) }
			intro={ __(
				'To be safe, nothing is spent. Starting over removes the budget, the warning level and the prices saved here.',
				'adi-trainer'
			) }
		>
			{ error && <Failure>{ error }</Failure> }
			<Button
				variant="primary"
				isBusy={ busy }
				disabled={ busy }
				onClick={ () => save( { site_monthly_micros: null } ) }
			>
				{ __( 'Start over', 'adi-trainer' ) }
			</Button>
		</Panel>
	);
}

export function Budgets() {
	const budgets = useRead( '/budgets' );
	const [ saved, setSaved ] = useState( 0 );
	const [ confirmed, setConfirmed ] = useState( false );

	useEffect( () => {
		setConfirmed( saved > 0 );
		const hide = setTimeout( () => setConfirmed( false ), 4000 );

		return () => clearTimeout( hide );
	}, [ saved ] );

	const reload = () => {
		setSaved( ( count ) => count + 1 );
		budgets.reload();
	};

	return (
		<Answered read={ budgets }>
			{ ( data ) =>
				data.unreadable ? (
					<Unreadable reload={ reload } />
				) : (
					<>
						<Month data={ data } />
						<Site
							key={ `${ data.site.cap_micros }-${ data.alert_percent }` }
							data={ data }
							reload={ reload }
						/>
						{ data.delegated && (
							<Delegated
								key={ `delegated-${ data.delegated.cap_micros }` }
								data={ data }
								reload={ reload }
							/>
						) }
						<Prices data={ data } reload={ reload } />
						<Agents data={ data } />
						<div className="adit-toast" role="status">
							{ confirmed && <span>{ __( 'Saved', 'adi-trainer' ) }</span> }
						</div>
					</>
				)
			}
		</Answered>
	);
}
