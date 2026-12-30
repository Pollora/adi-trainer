import assert from 'node:assert/strict';
import test from 'node:test';
import {
	erasesMore,
	modelOptions,
	retentionChange,
	retentionForm,
} from '../../assets/src/format.js';

const current = {
	days: 30,
	changeset_days: 90,
	pending_days: 7,
	redacted: false,
};

test( 'sends a retention only when it is complete and differs', () => {
	const form = retentionForm( current );

	assert.equal( retentionChange( current, form ), null );
	assert.equal( retentionChange( current, { ...form, days: '' } ), null );
	assert.equal( retentionChange( current, { ...form, days: '1.5' } ), null );
	assert.equal(
		retentionChange( current, { ...form, pending_days: '0' } ),
		null
	);
	assert.equal( retentionChange( current, { ...form, days: '0' } ).days, 0 );
} );

test( 'says when a change erases what was kept', () => {
	assert.equal( erasesMore( current, { ...current, days: 60 } ), false );
	assert.equal( erasesMore( current, { ...current, days: 29 } ), true );
	assert.equal( erasesMore( current, { ...current, redacted: true } ), true );
	assert.equal(
		erasesMore( { ...current, redacted: true }, current ),
		false
	);
} );

test( 'offers the models not chosen yet', () => {
	const providers = [
		{ id: 'a', name: 'A', models: [ { id: 'one', name: 'One' } ] },
		{ id: 'b', name: 'B', models: null },
	];

	assert.deepEqual( modelOptions( providers, [] ), [
		{ value: 'a/one', label: 'A — One' },
	] );
	assert.deepEqual( modelOptions( providers, [ 'a/one' ] ), [] );
} );
