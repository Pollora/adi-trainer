import { __ } from '@wordpress/i18n';
import { changedFields, diffLines } from './diff';

const colors = { removed: '#fcecec', added: '#e9f7ea', same: 'transparent' };
const signs = { removed: '- ', added: '+ ', same: '  ' };
const block = { whiteSpace: 'pre-wrap', margin: 0 };

/* What is approved is shown whole: a long value scrolls, it is never cut. */
export const long = { ...block, maxHeight: 400, overflow: 'auto' };

/* The values come from the site and from a model: they are shown as text. */
function Field( { field } ) {
	const lines =
		field.before.includes( '\n' ) || field.after.includes( '\n' )
			? diffLines( field.before, field.after )
			: null;

	return (
		<tr>
			<th style={ { width: 160 } }>{ field.name }</th>
			{ lines ? (
				<td colSpan={ 2 }>
					<div style={ { maxHeight: 400, overflow: 'auto' } }>
					{ lines.map( ( line, index ) => (
						<pre
							key={ index }
							style={ { ...block, background: colors[ line.kind ] } }
						>
							{ signs[ line.kind ] + line.text }
						</pre>
					) ) }
					</div>
				</td>
			) : (
				<>
					<td style={ { background: colors.removed } }>
						<pre style={ long }>{ field.before }</pre>
					</td>
					<td style={ { background: colors.added } }>
						<pre style={ long }>{ field.after }</pre>
					</td>
				</>
			) }
		</tr>
	);
}

function title( change ) {
	const object = `${ change.type ?? '' } ${ change.object_id ?? '' }`;

	if ( ! change.before ) {
		return `${ object } — ${ __( 'created', 'adi-trainer' ) }`;
	}

	return change.after
		? object
		: `${ object } — ${ __( 'removed', 'adi-trainer' ) }`;
}

export function Changes( { list } ) {
	return list.map( ( change, index ) => (
		<div key={ index }>
			<h4>{ title( change ) }</h4>
			<table className="widefat">
				<tbody>
					{ changedFields( change ).map( ( field ) => (
						<Field key={ field.name } field={ field } />
					) ) }
				</tbody>
			</table>
		</div>
	) );
}
