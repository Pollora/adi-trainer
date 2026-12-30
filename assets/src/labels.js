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
