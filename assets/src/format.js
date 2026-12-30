/* What the screens show of the values of adi/v1. No WordPress here: tested with node. */

/** Money travels in millionths. */
export function money( micros ) {
	return ( micros / 1000000 ).toFixed( micros % 10000 === 0 ? 2 : 6 );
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
export function budgetUse( { spent_micros, reserved_micros, cap_micros } ) {
	const used = spent_micros + reserved_micros;

	if ( cap_micros === null ) {
		return { used, share: null, near: false };
	}

	const share = cap_micros === 0 ? 1 : used / cap_micros;

	return { used, share, near: share >= 0.8 };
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

	if ( budgetUse( status.month ).near ) {
		found.push( { kind: 'site_budget' } );
	}

	for ( const agent of agents ) {
		if ( ! agent.valid ) {
			found.push( { kind: 'invalid', agent: agent.id } );
		} else if ( agent.stopped ) {
			found.push( { kind: 'agent_stopped', agent: agent.id } );
		} else if ( agent.month && budgetUse( agent.month ).near ) {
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
