import { Notice, Spinner } from '@wordpress/components';

export function Failure( { children } ) {
	return (
		<Notice status="error" isDismissible={ false }>
			{ children }
		</Notice>
	);
}

/** Shows its content once a read answered. */
export function Answered( { read, children } ) {
	if ( read.error ) {
		return <Failure>{ read.error }</Failure>;
	}

	return read.data === undefined ? <Spinner /> : children( read.data );
}
