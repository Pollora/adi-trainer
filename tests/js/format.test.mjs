import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	asText,
	isOpen,
	money,
	runsQuery,
} from '../../assets/src/format.js';

test( 'money keeps the millionths only when there are some', () => {
	assert.equal( money( 1500000 ), '1.50' );
	assert.equal( money( 1234 ), '0.001234' );
} );

test( 'a search sends only the filters that are set', () => {
	const query = new URLSearchParams(
		runsQuery( { agent: 'writer', status: '', object_id: '4' }, 2 )
	);

	assert.deepEqual( Object.fromEntries( query ), {
		agent: 'writer',
		page: '2',
		per_page: '20',
	} );
} );

test( 'a day is searched from its first second to its last', () => {
	const query = new URLSearchParams(
		runsQuery( { from: '2026-12-30', to: '2026-12-30' }, 1 )
	);

	assert.equal(
		new Date( query.get( 'to' ) ) - new Date( query.get( 'from' ) ),
		86399000
	);
} );

test( 'only a run not ended yet can be cancelled', () => {
	assert.equal( isOpen( 'awaiting_approval' ), true );
	assert.equal( isOpen( 'completed' ), false );
} );

test( 'a long value is cut', () => {
	assert.equal( asText( 'abcdef', 3 ), 'abc…' );
	assert.equal( asText( { a: 1 } ), '{\n  "a": 1\n}' );
} );
