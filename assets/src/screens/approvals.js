import {
	Button,
	Card,
	CardBody,
	CardHeader,
	Notice,
	TextControl,
} from '@wordpress/components';
import { useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import { post, useRead } from '../api';
import { Changes, long } from '../changes';
import { Answered, Empty, Failure, Panel } from '../parts';
import { Edit } from '../edit';

const runLink = ( id ) => `admin.php?page=adi-trainer-journal#${ id }`;

function Request( { request, busy, decide } ) {
	const [ comment, setComment ] = useState( '' );
	const [ editing, setEditing ] = useState( false );

	return (
		<Card>
			<CardHeader>
				<strong>{ `${ request.agent } — ${ request.ability }` }</strong>
				<span>
					<a href={ runLink( request.run ) }>
						{ new Date( request.requested_at ).toLocaleString() }
					</a>
					{ request.initiator &&
						` · ${ sprintf(
							/* translators: %s: a user name. */
							__( 'asked by %s', 'adi-trainer' ),
							request.initiator
						) }` }
				</span>
			</CardHeader>
			<CardBody>
				{ request.justification && (
					<>
						<h4>{ __( 'What the agent says', 'adi-trainer' ) }</h4>
						<pre style={ long }>
							{ request.justification }
						</pre>
					</>
				) }
				{ request.changes ? (
					<Changes list={ request.changes } />
				) : (
					<Notice status="warning" isDismissible={ false }>
						{ __(
							'What this call would change cannot be shown: read its arguments.',
							'adi-trainer'
						) }
					</Notice>
				) }
				<details open={ ! request.changes }>
					<summary>{ __( 'Arguments', 'adi-trainer' ) }</summary>
					<pre style={ long }>
						{ JSON.stringify( request.arguments, null, 2 ) }
					</pre>
				</details>
				{ ! request.may_approve && (
					<p>
						{ __(
							'You asked for this run: someone else has to approve it. You can refuse it.',
							'adi-trainer'
						) }
					</p>
				) }
				<TextControl
					__nextHasNoMarginBottom
					__next40pxDefaultSize
					label={ __( 'Comment', 'adi-trainer' ) }
					maxLength={ 2000 }
					value={ comment }
					onChange={ setComment }
				/>
				<p>
					<Button
						variant="primary"
						disabled={ busy || editing || ! request.may_approve }
						onClick={ () =>
							decide( `/approvals/${ request.id }/approve`, { comment } )
						}
					>
						{ __( 'Approve', 'adi-trainer' ) }
					</Button>{ ' ' }
					<Button
						variant="secondary"
						disabled={ busy || ! request.may_approve }
						onClick={ () => setEditing( ! editing ) }
					>
						{ editing
							? __( 'Leave as asked', 'adi-trainer' )
							: __( 'Edit', 'adi-trainer' ) }
					</Button>{ ' ' }
					<Button
						variant="secondary"
						isDestructive
						disabled={ busy }
						onClick={ () =>
							decide( `/approvals/${ request.id }/refuse`, { comment } )
						}
					>
						{ __( 'Refuse', 'adi-trainer' ) }
					</Button>
				</p>
				{ editing && (
					<Edit
						request={ request }
						comment={ comment }
						busy={ busy }
						decide={ decide }
					/>
				) }
			</CardBody>
		</Card>
	);
}

/** A dry run whose changes wait to be applied. */
function Proposal( { run, busy, decide } ) {
	const [ opened, setOpened ] = useState( false );
	const changes = useRead( opened ? `/runs/${ run.id }/changes` : null );

	return (
		<Card>
			<CardHeader>
				<strong>{ run.agent }</strong>
				<a href={ runLink( run.id ) }>
					{ new Date( run.queued_at ).toLocaleString() }
				</a>
			</CardHeader>
			<CardBody>
				{ opened && (
					<Answered read={ changes }>
						{ ( list ) => (
							<Changes
								list={ list.filter(
									( change ) => change.status === 'pending'
								) }
							/>
						) }
					</Answered>
				) }
				{ ! run.may_approve && (
					<p>
						{ __(
							'You asked for this run: someone else has to apply it.',
							'adi-trainer'
						) }
					</p>
				) }
				<p>
					<Button variant="secondary" onClick={ () => setOpened( ! opened ) }>
						{ __( 'Read the changes', 'adi-trainer' ) }
					</Button>{ ' ' }
					{ /* Applying is for what has been read. */ }
					<Button
						variant="primary"
						disabled={ busy || ! run.may_approve || ! changes.data }
						onClick={ () => decide( `/runs/${ run.id }/apply` ) }
					>
						{ __( 'Apply', 'adi-trainer' ) }
					</Button>
				</p>
			</CardBody>
		</Card>
	);
}

export function Approvals() {
	const requests = useRead( '/approvals?per_page=20' );
	const proposals = useRead( '/runs?awaiting_apply=1&per_page=20' );
	const [ busy, setBusy ] = useState( false );
	const [ error, setError ] = useState( '' );

	const decide = async ( path, data ) => {
		setBusy( true );
		setError( '' );

		try {
			const answer = await post( path, data );
			setError( answer.error ?? '' );
		} catch ( failure ) {
			setError( failure.message );
		}

		setBusy( false );
		requests.reload();
		proposals.reload();
	};

	return (
		<>
			{ error && <Failure>{ error }</Failure> }
			<h2>{ __( 'Waiting for a decision', 'adi-trainer' ) }</h2>
			<Answered read={ requests }>
				{ ( list ) =>
					list.length === 0 ? (
						<Panel>
							<Empty
								icon="approve"
								title={ __( 'Nothing waits.', 'adi-trainer' ) }
							>
								<p>
									{ __(
										'When an agent wants to do something sensitive, the request appears here and waits for you.',
										'adi-trainer'
									) }
								</p>
							</Empty>
						</Panel>
					) : (
						list.map( ( request ) => (
							<Request
								key={ request.id }
								request={ request }
								busy={ busy }
								decide={ decide }
							/>
						) )
					)
				}
			</Answered>
			<h2>{ __( 'Proposed, not yet written', 'adi-trainer' ) }</h2>
			<Answered read={ proposals }>
				{ ( list ) =>
					list.length === 0 ? (
						<Panel>
							<Empty
								icon="task"
								title={ __( 'Nothing is proposed.', 'adi-trainer' ) }
							>
								<p>
									{ __(
										'A task given “without changing anything” leaves its proposals here, for you to apply or ignore.',
										'adi-trainer'
									) }
								</p>
							</Empty>
						</Panel>
					) : (
						list.map( ( run ) => (
							<Proposal
								key={ run.id }
								run={ run }
								busy={ busy }
								decide={ decide }
							/>
						) )
					)
				}
			</Answered>
		</>
	);
}
