import { __ } from '@wordpress/i18n';

export const statuses = () => ( {
	queued: __( 'Queued', 'adi-trainer' ),
	running: __( 'Running', 'adi-trainer' ),
	awaiting_approval: __( 'Awaiting approval', 'adi-trainer' ),
	completed: __( 'Completed', 'adi-trainer' ),
	failed: __( 'Failed', 'adi-trainer' ),
	cancelled: __( 'Cancelled', 'adi-trainer' ),
	budget_exceeded: __( 'Over budget', 'adi-trainer' ),
	timed_out: __( 'Timed out', 'adi-trainer' ),
} );

/* The levels of model, and the kinds of data, as a person chooses between them. */
export const levels = () => ( {
	small: [
		__( 'Quick and cheap', 'adi-trainer' ),
		__( 'Simple, repetitive jobs.', 'adi-trainer' ),
	],
	standard: [
		__( 'Everyday', 'adi-trainer' ),
		__( 'Most jobs. Choose this one first.', 'adi-trainer' ),
	],
	expert: [
		__( 'Expert', 'adi-trainer' ),
		__( 'Long or delicate jobs. The most expensive.', 'adi-trainer' ),
	],
} );

export const kinds = () => ( {
	public: [
		__( 'Public', 'adi-trainer' ),
		__( 'What is already published, or about to be.', 'adi-trainer' ),
	],
	internal: [
		__( 'Internal', 'adi-trainer' ),
		__( 'Drafts, settings, figures not published.', 'adi-trainer' ),
	],
	personal: [
		__( 'Personal', 'adi-trainer' ),
		__(
			'Anything that identifies a person. Sent nowhere until you allow a provider.',
			'adi-trainer'
		),
	],
} );
