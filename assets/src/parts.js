import { Notice, Spinner } from '@wordpress/components';
import { Icon } from './icons';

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

/** A titled block of a screen, with a sentence saying what it is for. */
export function Panel( { title, intro, actions, tone, children } ) {
	return (
		<section
			className={ `adit-panel${ tone ? ` adit-panel--${ tone }` : '' }` }
		>
			{ ( title || actions ) && (
				<header className="adit-panel__head">
					<div>
						{ title && <h2>{ title }</h2> }
						{ intro && <p>{ intro }</p> }
					</div>
					{ actions && <div className="adit-panel__actions">{ actions }</div> }
				</header>
			) }
			{ children }
		</section>
	);
}

/** One figure, with what it counts and where it leads. */
export function Stat( { icon, label, value, children } ) {
	return (
		<div className="adit-stat">
			<span className="adit-stat__icon">
				<Icon name={ icon } />
			</span>
			<span className="adit-stat__label">{ label }</span>
			<strong className="adit-stat__value">{ value }</strong>
			{ children && <span className="adit-stat__more">{ children }</span> }
		</div>
	);
}

/** A state in words: the colour only helps. */
export function Badge( { tone = 'quiet', children } ) {
	return <span className={ `adit-badge adit-badge--${ tone }` }>{ children }</span>;
}

/**
 * How much of a cap is taken, or of a job done with `progress`, where full is
 * good; the words beside it say the same.
 */
export function Meter( { share, near, label, progress } ) {
	if ( share === null ) {
		return null;
	}

	let tone = near ? 'warn' : 'ok';

	if ( share >= 1 && ! progress ) {
		tone = 'bad';
	}

	return (
		<div
			className={ `adit-meter adit-meter--${ tone }` }
			role="meter"
			aria-label={ label }
			aria-valuemin={ 0 }
			aria-valuemax={ 100 }
			aria-valuenow={ Math.min( 100, Math.round( share * 100 ) ) }
		>
			<span style={ { width: `${ Math.min( 1, share ) * 100 }%` } } />
		</div>
	);
}

/** What a screen says while there is nothing on it: why, and what to do. */
export function Empty( { icon, title, children } ) {
	return (
		<div className="adit-empty">
			<span className="adit-empty__icon">
				<Icon name={ icon } size={ 28 } />
			</span>
			<h3>{ title }</h3>
			{ children }
		</div>
	);
}
