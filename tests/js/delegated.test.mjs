import assert from 'node:assert/strict';
import { test } from 'node:test';
import { delegatedChange } from '../../assets/src/format.js';

test( 'only a readable amount that differs is sent for outside assistants', () => {
	const data = { delegated: { cap_micros: null } };

	assert.deepEqual( delegatedChange( data, '2.5' ), { delegated_monthly_micros: 2500000 } );
	assert.equal( delegatedChange( data, '' ), null );
	assert.equal( delegatedChange( data, 'x' ), null );
	assert.deepEqual( delegatedChange( { delegated: { cap_micros: 5 } }, '' ), { delegated_monthly_micros: null } );
} );
