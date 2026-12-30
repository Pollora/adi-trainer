import apiFetch from '@wordpress/api-fetch';
import { useCallback, useEffect, useState } from '@wordpress/element';

/**
 * A read of adi/v1: what it answered, why it failed, and how to read it again.
 * A null path reads nothing.
 */
export function useRead( path ) {
	const [ state, setState ] = useState( {} );
	const [ turn, setTurn ] = useState( 0 );

	useEffect( () => {
		// An answer to a question that is no longer asked is dropped.
		let asked = true;
		// Reading the same thing again keeps what is shown until the answer is
		// there: the screen neither jumps nor loses what is being typed.
		setState( ( before ) => ( before.path === path ? before : {} ) );

		if ( path === null ) {
			return;
		}

		apiFetch( { path: `/adi/v1${ path }`, parse: false } )
			.then( async ( response ) => ( {
				data: await response.json(),
				pages: Number( response.headers.get( 'X-WP-TotalPages' ) ),
			} ) )
			.catch( async ( failure ) => ( {
				error:
					( await failure.json?.().catch( () => null ) )?.message ??
					failure.message ??
					String( failure.status ),
			} ) )
			.then( ( answer ) => asked && setState( { ...answer, path } ) );

		return () => {
			asked = false;
		};
	}, [ path, turn ] );

	const reload = useCallback( () => setTurn( ( n ) => n + 1 ), [] );

	// What a write answered is shown at once, so that the next change starts from it.
	const replace = useCallback(
		( data ) => setState( { data, path } ),
		[ path ]
	);

	// What answered another question is never given for this one.
	return state.path === path
		? { ...state, reload, replace }
		: { reload, replace };
}

export function post( path, data ) {
	return apiFetch( { path: `/adi/v1${ path }`, method: 'POST', data } );
}
