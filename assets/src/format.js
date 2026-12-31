/* What the screens show of the values of adi/v1. No WordPress here: tested with node. */

/**
 * Money travels in millionths. Shown to the cent, unless it is less than one: a
 * single call often is, and must not read as nothing.
 */
export function money( micros ) {
	const small = micros > 0 && micros < 10000;

	return ( micros / 1000000 ).toFixed( small ? 6 : 2 );
}

/**
 * The query of a journal search. Empty filters are left out, and a day covers its
 * whole length where the browser is.
 */
export function runsQuery( filters, page ) {
	const query = new URLSearchParams( { page, per_page: 20 } );
	const { from, to, ...rest } = filters;

	for ( const [ name, value ] of Object.entries( rest ) ) {
		if ( value ) {
			query.set( name, value );
		}
	}

	if ( rest.object_id && ! rest.object_type ) {
		query.delete( 'object_id' );
	}

	if ( from ) {
		query.set( 'from', new Date( `${ from }T00:00:00` ).toISOString() );
	}

	if ( to ) {
		query.set( 'to', new Date( `${ to }T23:59:59` ).toISOString() );
	}

	return query.toString();
}

/** Whether a run has not ended yet, and so can be cancelled. */
export function isOpen( status ) {
	return [ 'queued', 'running', 'awaiting_approval' ].includes( status );
}

/** Any value of a run, as text and no longer than a screen can bear. */
export function asText( value, limit = 5000 ) {
	const text =
		typeof value === 'string'
			? value
			: JSON.stringify( value, null, 2 ) ?? '';

	return text.length > limit ? `${ text.slice( 0, limit ) }…` : text;
}

/** Midnight today where the browser is. */
export function startOfDay( now = new Date() ) {
	const day = new Date( now );
	day.setHours( 0, 0, 0, 0 );

	return day.toISOString();
}

/** What a budget has left to say: how much of it is taken, and whether it is nearly gone. */
export function budgetUse(
	{ spent_micros, reserved_micros, cap_micros },
	alertPercent = 80
) {
	const used = spent_micros + reserved_micros;

	if ( cap_micros === null ) {
		return { used, share: null, near: false };
	}

	const share = cap_micros === 0 ? 1 : used / cap_micros;

	return { used, share, near: share >= alertPercent / 100 };
}

/** What deserves a look, from the status of the site and its agents. */
export function alerts( status, agents ) {
	const found = [];

	if ( status.stopped ) {
		found.push( { kind: 'stopped' } );
	}

	for ( const state of [ 'failed', 'budget_exceeded', 'timed_out' ] ) {
		if ( status.runs[ state ] > 0 ) {
			found.push( { kind: state, count: status.runs[ state ] } );
		}
	}

	const month = budgetUse( status.month, status.alert_percent );

	if ( month.share >= 1 ) {
		found.push( { kind: 'site_spent' } );
	} else if ( month.near ) {
		found.push( { kind: 'site_budget' } );
	}

	for ( const agent of agents ) {
		if ( ! agent.valid ) {
			found.push( { kind: 'invalid', agent: agent.id } );
		} else if ( agent.stopped ) {
			found.push( { kind: 'agent_stopped', agent: agent.id } );
		} else if (
			agent.month &&
			budgetUse( agent.month, status.alert_percent ).near
		) {
			found.push( { kind: 'agent_budget', agent: agent.id } );
		}
	}

	return found;
}

/** An amount typed by a person, in millionths; null when empty, undefined when unreadable. */
export function micros( typed ) {
	const text = typed.trim().replace( ',', '.' );

	if ( text === '' ) {
		return null;
	}

	return /^\d{1,9}(\.\d{1,6})?$/.test( text )
		? Math.round( Number( text ) * 1e6 )
		: undefined;
}

/** The form of the settings of an agent, as it starts. */
export function settingsForm( settings ) {
	const amount = ( value ) => ( value === null ? '' : String( value / 1e6 ) );

	return {
		enabled: settings.enabled,
		schedule: settings.schedule,
		approval: settings.approval,
		run: amount( settings.run_micros ),
		month: amount( settings.month_micros ),
	};
}

/**
 * What to send: the fields that differ from what applies now, and nothing else, so
 * that the rest stays as the code says. Null when an amount cannot be read.
 */
export function settingsChanges( settings, form ) {
	const changes = {};

	for ( const field of [ 'enabled', 'schedule', 'approval' ] ) {
		if ( form[ field ] !== settings[ field ] ) {
			changes[ field ] = form[ field ];
		}
	}

	const run = micros( form.run );
	const month = micros( form.month );

	if ( run === undefined || month === undefined ) {
		return null;
	}

	if ( run !== settings.run_micros || month !== settings.month_micros ) {
		changes.budget = { run_micros: run, month_micros: month };
	}

	return changes;
}

/** The arguments typed by a person; null unless they are a JSON object. */
export function argumentsFrom( typed ) {
	try {
		const value = JSON.parse( typed );

		return value && typeof value === 'object' && ! Array.isArray( value )
			? value
			: null;
	} catch {
		return null;
	}
}

/**
 * What to send for the budget of the site: what differs from what applies. Null
 * when the amount or the share cannot be read. A budget set in code is left alone.
 */
export function siteChanges( data, cap, alert ) {
	const changes = {};
	const percent = Number( alert );

	if ( ! Number.isInteger( percent ) || percent < 1 || percent > 100 ) {
		return null;
	}

	if ( percent !== data.alert_percent ) {
		changes.alert_percent = percent;
	}

	if ( data.site.source !== 'code' ) {
		const typed = micros( cap );

		if ( typed === undefined ) {
			return null;
		}

		if ( typed !== data.site.cap_micros ) {
			changes.site_monthly_micros = typed;
		}
	}

	return changes;
}

/**
 * What to send for the budget of outside assistants; null while the amount cannot be
 * read or changes nothing.
 */
export function delegatedChange( data, cap ) {
	const typed = micros( cap );

	return typed === undefined || typed === data.delegated.cap_micros
		? null
		: { delegated_monthly_micros: typed };
}

/**
 * Domain names as typed, one a line; an address pasted whole gives its domain.
 */
export function domains( typed ) {
	return [
		...new Set(
			typed
				.split( /[\s,]+/ )
				.map( ( entry ) =>
					entry
						.toLowerCase()
						.replace( /^[a-z]+:\/\//, '' )
						.replace( /[/:?#].*$/, '' )
				)
				.filter( Boolean )
		),
	];
}

/**
 * The price of a model as typed, ready to send; null while it cannot be sent: an
 * input or an output is missing or unreadable, or nothing changed.
 */
export function priceChange( row, form ) {
	const input = micros( form.input );
	const output = micros( form.output );
	const cached = micros( form.cached );

	if ( typeof input !== 'number' || typeof output !== 'number' ) {
		return null;
	}

	if ( cached === undefined ) {
		return null;
	}

	const same =
		row.price &&
		row.price.input_micros === input &&
		row.price.output_micros === output &&
		row.price.cached_input_micros === cached;

	return same
		? null
		: {
				model: row.model,
				input_micros: input,
				output_micros: output,
				cached_input_micros: cached,
		  };
}

/** The retention as the fields of the form show it. */
export function retentionForm( retention ) {
	return {
		days: String( retention.days ),
		changeset_days: String( retention.changeset_days ),
		pending_days: String( retention.pending_days ),
		redacted: retention.redacted,
	};
}

/**
 * The retention as typed, ready to send; null while it cannot be: a number of days
 * is not one, or nothing changed.
 */
export function retentionChange( retention, form ) {
	const next = { redacted: form.redacted };
	const least = { days: 0, changeset_days: 0, pending_days: 1 };

	for ( const [ name, minimum ] of Object.entries( least ) ) {
		const typed = form[ name ].trim();
		const value = Number( typed );

		if (
			! /^\d+$/.test( typed ) ||
			value < minimum ||
			value > 3650
		) {
			return null;
		}

		next[ name ] = value;
	}

	return Object.entries( next ).every(
		( [ name, value ] ) => retention[ name ] === value
	)
		? null
		: next;
}

/** Whether a new retention erases something the current one keeps. */
export function erasesMore( current, next ) {
	return (
		( next.redacted && ! current.redacted ) ||
		[ 'days', 'changeset_days', 'pending_days' ].some(
			( name ) => next[ name ] < current[ name ]
		)
	);
}

/**
 * The models that can still be added to a level, grouped by provider, as the
 * options of a list.
 */
export function modelOptions( providers, chosen ) {
	return providers.flatMap( ( provider ) =>
		( provider.models ?? [] )
			.map( ( model ) => ( {
				value: `${ provider.id }/${ model.id }`,
				label: `${ provider.name } — ${ model.name }`,
			} ) )
			.filter( ( option ) => ! chosen.includes( option.value ) )
	);
}

/** The form of an agent created here: what was saved, or what to start from. */
export function agentForm( agent ) {
	// Exactly what was saved: rounded, saving again would change the limit.
	const amount = ( value ) =>
		value === null || value === undefined ? '' : String( value / 1e6 );

	return {
		label: agent?.label ?? '',
		instructions: agent?.instructions ?? '',
		abilities: agent?.abilities ?? [],
		tier: agent?.tier ?? 'standard',
		sensitivity: agent?.sensitivity ?? 'internal',
		run: amount( agent?.per_run_micros ),
		month: amount( agent?.per_month_micros ),
		schedule: agent?.schedule ?? '',
	};
}

/**
 * What the form would save, and what is still missing before it can be. Who may not
 * set budgets sends none. An ability no longer offered is left out.
 */
export function agentDraft( form, offered, mayBudget ) {
	const names = offered.map( ( ability ) => ability.name );
	const abilities = form.abilities.filter( ( one ) => names.includes( one ) );
	const draft = {
		label: form.label.trim(),
		instructions: form.instructions.trim(),
		abilities,
		tier: form.tier,
		sensitivity: form.sensitivity,
		schedule: form.schedule,
	};
	const missing = [];

	if ( ! draft.label ) {
		missing.push( 'label' );
	}

	if ( ! draft.instructions ) {
		missing.push( 'instructions' );
	}

	if ( abilities.length === 0 ) {
		missing.push( 'abilities' );
	}

	if ( mayBudget ) {
		const month = micros( form.month );
		const run = micros( form.run );

		if ( month === null || month === undefined ) {
			missing.push( 'month' );
		}

		if ( run === undefined || ( run !== null && run > month ) ) {
			missing.push( 'run' );
		}

		draft.per_month_micros = month ?? null;
		draft.per_run_micros = run ?? null;
	}

	return { draft, missing };
}

/*
 * Where a step stands, a run held for an approval included, and a step that ended
 * well although one of its actions failed.
 */
export function stepState( step ) {
	if ( step.status === 'done' && step.failures?.length ) {
		return 'partial';
	}

	return step.status === 'running' && step.run?.status === 'awaiting_approval'
		? 'approval'
		: step.status;
}

/* Fill and border of a step on the diagram, by where it stands. */
const tones = {
	running: 'fill:#eef1fd,stroke:#3858e9,stroke-width:2px',
	approval: 'fill:#fcf9e8,stroke:#dba617,stroke-width:2px',
	waiting: 'fill:#fcf9e8,stroke:#dba617,stroke-width:2px',
	done: 'fill:#edfaef,stroke:#00a32a',
	partial: 'fill:#fcf9e8,stroke:#d63638,stroke-width:2px',
	failed: 'fill:#fcf0f1,stroke:#d63638',
	skipped: 'fill:#f6f7f7,stroke:#c3c4c7,color:#646970',
};

/*
 * The diagram of a mission with each step coloured by where it stands: the node of
 * the n-th step is `s<n>`. A checkpoint is named only by its id, so it takes the
 * words given instead.
 */
export function diagramSource( mermaid, steps, decision ) {
	const used = new Set();
	const lines = [];

	steps.forEach( ( step, rank ) => {
		const state = stepState( step );

		if ( tones[ state ] ) {
			used.add( state );
			lines.push( `    class s${ rank } ${ state }` );
		}
	} );

	return (
		mermaid.replace(
			/^( {4}s\d+)\{"[^"\n]*"\}$/gm,
			( line, node ) => `${ node }{{"${ decision }"}}`
		) +
		[ ...used ]
			.map( ( state ) => `    classDef ${ state } ${ tones[ state ] }\n` )
			.join( '' ) +
		lines.map( ( line ) => `${ line }\n` ).join( '' )
	);
}

/**
 * The declared datasets with what was measured on them, best model first: the
 * higher score, then the cheaper one. A report whose dataset is no longer
 * declared is still shown.
 */
export function evaluationGroups( { datasets, reports } ) {
	const groups = new Map();
	const group = ( { agent, label, dataset, cases } ) => {
		const key = `${ agent }/${ dataset }`;

		if ( ! groups.has( key ) ) {
			groups.set( key, { key, agent, label, dataset, cases, reports: [] } );
		}

		return groups.get( key );
	};

	datasets.forEach( group );
	reports.forEach( ( report ) => group( report ).reports.push( report ) );

	return [ ...groups.values() ].map( ( one ) => ( {
		...one,
		// A model stopped half way was not measured on the same examples: last,
		// however well it did on those it got.
		reports: [ ...one.reports ].sort(
			( a, b ) =>
				( a.ran < a.cases ) - ( b.ran < b.cases ) ||
				b.score - a.score ||
				a.cost_micros - b.cost_micros
		),
	} ) );
}

/** A share as whole percents; null when there is nothing to share. */
export function percent( part, of ) {
	return of > 0 ? Math.round( ( part / of ) * 100 ) : null;
}

/** A time at work, short. */
export function duration( seconds ) {
	if ( seconds === null || seconds === undefined ) {
		return '—';
	}

	return seconds < 60
		? `${ seconds } s`
		: `${ Math.floor( seconds / 60 ) } min ${ seconds % 60 } s`;
}

/** The last months, newest first, as `YYYY-MM` where the browser is. */
export function lastMonths( count, now = new Date() ) {
	return Array.from( { length: count }, ( unused, back ) => {
		const month = new Date( now.getFullYear(), now.getMonth() - back, 1 );

		return `${ month.getFullYear() }-${ String( month.getMonth() + 1 ).padStart( 2, '0' ) }`;
	} );
}

const counted = [ 'runs', 'completed', 'failed', 'finished', 'decisions', 'approved', 'cost_micros', 'test_cost_micros' ];

/**
 * Usage rows added up by what `key` says of them; a null key leaves a row out.
 * Time saved stays null while no agent of the group declares one.
 */
export function usageBy( rows, key ) {
	const groups = new Map();

	for ( const row of rows ) {
		const name = key( row );

		if ( name === null || name === undefined ) {
			continue;
		}

		const group = groups.get( name ) ?? {
			...Object.fromEntries( counted.map( ( field ) => [ field, 0 ] ) ),
			key: name,
			saved_minutes: null,
			row,
		};

		counted.forEach( ( field ) => ( group[ field ] += row[ field ] ) );

		if ( row.saved_minutes !== null ) {
			group.saved_minutes = ( group.saved_minutes ?? 0 ) + row.saved_minutes;
		}

		groups.set( name, group );
	}

	return [ ...groups.values() ].sort(
		( a, b ) => b.cost_micros - a.cost_micros
	);
}

/** Minutes as a person says them: 45 min, 2 h, 2 h 05. */
export function hours( minutes ) {
	if ( minutes === null || minutes === undefined ) {
		return '—';
	}

	if ( minutes < 60 ) {
		return `${ minutes } min`;
	}

	const rest = minutes % 60;

	return rest === 0
		? `${ Math.floor( minutes / 60 ) } h`
		: `${ Math.floor( minutes / 60 ) } h ${ String( rest ).padStart( 2, '0' ) }`;
}
