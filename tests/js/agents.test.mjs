import assert from 'node:assert/strict';
import test from 'node:test';
import { agentDraft, agentForm } from '../../assets/src/format.js';

const offered = [ { name: 'site/read' }, { name: 'site/write' } ];
const complete = {
	...agentForm(),
	label: ' Writer ',
	instructions: 'Write.',
	abilities: [ 'site/write', 'site/gone' ],
	month: '10',
};

test( 'says what is missing before an agent can be created', () => {
	assert.deepEqual( agentDraft( agentForm(), offered, true ).missing, [
		'label',
		'instructions',
		'abilities',
		'month',
	] );
	assert.deepEqual(
		agentDraft( { ...complete, run: '11' }, offered, true ).missing,
		[ 'run' ]
	);
} );

test( 'sends what was typed, without the abilities no longer offered', () => {
	const { draft, missing } = agentDraft( complete, offered, true );

	assert.deepEqual( missing, [] );
	assert.equal( draft.label, 'Writer' );
	assert.deepEqual( draft.abilities, [ 'site/write' ] );
	assert.equal( draft.per_month_micros, 10000000 );
	assert.equal( draft.per_run_micros, null );
} );

test( 'sends no budget for who may not set one, and asks for none', () => {
	const { draft, missing } = agentDraft(
		{ ...complete, month: '' },
		offered,
		false
	);

	assert.deepEqual( missing, [] );
	assert.equal( 'per_month_micros' in draft, false );
} );

test( 'reads back what was saved', () => {
	const form = agentForm( {
		label: 'A',
		per_month_micros: 2500000,
		per_run_micros: null,
	} );

	assert.equal( form.month, '2.5' );
	assert.equal( form.run, '' );
} );

test( 'saves again the limit it read, to the millionth', () => {
	const form = {
		...agentForm( { per_month_micros: 125000 } ),
		label: 'A',
		instructions: 'B',
		abilities: [ 'site/read' ],
	};

	assert.equal(
		agentDraft( form, offered, true ).draft.per_month_micros,
		125000
	);
} );
