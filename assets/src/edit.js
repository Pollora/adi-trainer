import { Button, Notice, TextareaControl } from '@wordpress/components';
import { useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import { post } from './api';
import { Changes } from './changes';
import { argumentsFrom } from './format';
import { Failure } from './parts';

/* What is approved is what was previewed: writing again asks for a new preview. */
export function Edit( { request, comment, busy, decide } ) {
	// The whole arguments as asked, never a shortened copy.
	const [ typed, setTyped ] = useState( () =>
		JSON.stringify( request.arguments, null, 2 )
	);
	const [ shown, setShown ] = useState( null );
	const [ error, setError ] = useState( '' );

	const edited = argumentsFrom( typed );

	const preview = async () => {
		setError( '' );

		try {
			const answer = await post( `/approvals/${ request.id }/preview`, {
				arguments: edited,
			} );
			setShown( { typed, changes: answer.changes } );
		} catch ( failure ) {
			setError( failure.message );
		}
	};

	const current = shown && shown.typed === typed;

	return (
		<>
			{ error && <Failure>{ error }</Failure> }
			<TextareaControl
				label={ __( 'Arguments to approve instead', 'adi-trainer' ) }
				help={
					edited
						? undefined
						: __( 'This is not a JSON object.', 'adi-trainer' )
				}
				rows={ 12 }
				value={ typed }
				onChange={ setTyped }
			/>
			{ current &&
				( shown.changes ? (
					<Changes list={ shown.changes } />
				) : (
					<Notice status="warning" isDismissible={ false }>
						{ __(
							'What these arguments would change cannot be shown.',
							'adi-trainer'
						) }
					</Notice>
				) ) }
			<p>
				<Button
					variant="secondary"
					disabled={ busy || ! edited }
					onClick={ preview }
				>
					{ __( 'Preview', 'adi-trainer' ) }
				</Button>{ ' ' }
				<Button
					variant="primary"
					disabled={ busy || ! edited || ! current }
					onClick={ () =>
						decide( `/approvals/${ request.id }/approve`, {
							comment,
							arguments: edited,
						} )
					}
				>
					{ __( 'Approve with these arguments', 'adi-trainer' ) }
				</Button>
			</p>
		</>
	);
}
