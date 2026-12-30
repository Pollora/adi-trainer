/* What a change would do, ready to show. No WordPress here: tested with node. */

/** Longer texts are compared as two blocks: the line table would grow too large. */
const MOST_LINES = 1000;

/**
 * The lines of two texts, each kept, removed or added, from their longest common
 * sequence. Null when they are too long to compare line by line.
 */
export function diffLines( before, after ) {
	const a = before.split( '\n' );
	const b = after.split( '\n' );

	if ( a.length > MOST_LINES || b.length > MOST_LINES ) {
		return null;
	}

	// common[ i ][ j ] is the length of what a from i and b from j share.
	const common = Array.from( { length: a.length + 1 }, () =>
		new Array( b.length + 1 ).fill( 0 )
	);

	for ( let i = a.length - 1; i >= 0; i-- ) {
		for ( let j = b.length - 1; j >= 0; j-- ) {
			common[ i ][ j ] =
				a[ i ] === b[ j ]
					? common[ i + 1 ][ j + 1 ] + 1
					: Math.max( common[ i + 1 ][ j ], common[ i ][ j + 1 ] );
		}
	}

	const lines = [];
	let i = 0;
	let j = 0;

	while ( i < a.length || j < b.length ) {
		if ( i < a.length && j < b.length && a[ i ] === b[ j ] ) {
			lines.push( { kind: 'same', text: a[ i ] } );
			i++;
			j++;
		} else if (
			i < a.length &&
			( j >= b.length || common[ i + 1 ][ j ] >= common[ i ][ j + 1 ] )
		) {
			lines.push( { kind: 'removed', text: a[ i++ ] } );
		} else {
			lines.push( { kind: 'added', text: b[ j++ ] } );
		}
	}

	return lines;
}

const text = ( value ) =>
	value === undefined || value === null
		? ''
		: typeof value === 'string'
		? value
		: JSON.stringify( value, null, 2 );

/**
 * The fields a change touches, with their values before and after as text. A field
 * with the same value on both sides is left out. Nothing before is a creation,
 * nothing after a removal.
 */
export function changedFields( { before, after } ) {
	const names = new Set( [
		...Object.keys( before ?? {} ),
		...Object.keys( after ?? {} ),
	] );

	return [ ...names ]
		.map( ( name ) => ( {
			name,
			before: text( before?.[ name ] ),
			after: text( after?.[ name ] ),
		} ) )
		.filter( ( field ) => field.before !== field.after );
}
