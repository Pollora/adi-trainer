import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hours, lastMonths, usageBy } from '../../assets/src/format.js';

const row = ( more ) => ( { runs: 1, completed: 1, failed: 0, finished: 1, decisions: 0, approved: 0, cost_micros: 10, test_cost_micros: 0, saved_minutes: null, mission: null, ...more } );

test( 'rows add up by agent, the dearest first', () => {
	const groups = usageBy( [ row( { agent: 'a' } ), row( { agent: 'b', cost_micros: 50, saved_minutes: 5 } ), row( { agent: 'a', saved_minutes: 3 } ) ], ( one ) => one.agent );

	assert.deepEqual( groups.map( ( g ) => [ g.key, g.completed, g.cost_micros, g.saved_minutes ] ), [ [ 'b', 1, 50, 5 ], [ 'a', 2, 20, 3 ] ] );
} );

test( 'work outside missions is left out of the figures by mission, and no estimate stays none', () => {
	const groups = usageBy( [ row(), row( { mission: 'launch' } ) ], ( one ) => one.mission );

	assert.equal( groups.length, 1 );
	assert.equal( groups[ 0 ].saved_minutes, null );
} );

test( 'months go back over the new year, and minutes are said short', () => {
	assert.deepEqual( lastMonths( 3, new Date( 2030, 1, 15 ) ), [ '2030-02', '2030-01', '2029-12' ] );
	assert.deepEqual( [ 45, 120, 125, null ].map( hours ), [ '45 min', '2 h', '2 h 05', '—' ] );
} );
