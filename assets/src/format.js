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
