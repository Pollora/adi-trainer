import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	argumentsFrom,
	settingsChanges,
	settingsForm,
	micros,
	alerts,
	asText,
	budgetUse,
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

test( 'a budget is near its end from four fifths on', () => {
	const month = { spent_micros: 70, reserved_micros: 10, cap_micros: 100 };

	assert.equal( budgetUse( month ).near, true );
	assert.equal( budgetUse( { ...month, cap_micros: null } ).share, null );
	assert.equal( budgetUse( { ...month, cap_micros: 0 } ).near, true );
} );

test( 'alerts name what deserves a look, and nothing else', () => {
	const month = { spent_micros: 0, reserved_micros: 0, cap_micros: null };
	const calm = { stopped: false, runs: { failed: 0, completed: 3 }, month };

	assert.deepEqual( alerts( calm, [ { id: 'a', valid: true, month } ] ), [] );
	assert.deepEqual(
		alerts( { ...calm, stopped: true, runs: { failed: 2 } }, [
			{ id: 'b', valid: false },
		] ),
		[
			{ kind: 'stopped' },
			{ kind: 'failed', count: 2 },
			{ kind: 'invalid', agent: 'b' },
		]
	);
} );

test( 'only what was changed is sent', () => {
	const now = {
		enabled: true,
		schedule: 'daily',
		approval: 'minimum',
		run_micros: 1500000,
		month_micros: null,
	};
	const form = settingsForm( now );

	assert.deepEqual( settingsChanges( now, form ), {} );
	assert.deepEqual(
		settingsChanges( now, { ...form, enabled: false, month: '20,5' } ),
		{
			enabled: false,
			budget: { run_micros: 1500000, month_micros: 20500000 },
		}
	);
	assert.equal( settingsChanges( now, { ...form, run: '-1' } ), null );
	assert.equal( micros( '1e9' ), undefined );
} );

test( 'edited arguments must be an object', () => {
	assert.deepEqual( argumentsFrom( '{"id":1}' ), { id: 1 } );
	assert.equal( argumentsFrom( '[1]' ), null );
	assert.equal( argumentsFrom( '{"id":' ), null );
} );
