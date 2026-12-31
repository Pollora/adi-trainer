import assert from 'node:assert/strict';
import { test } from 'node:test';
import { duration, evaluationGroups, percent } from '../../assets/src/format.js';

test( 'models are compared per set of examples, best first then cheapest', () => {
	const report = ( model, score, cost_micros ) => ( { agent: 'alt', label: 'Alt', dataset: 'default', cases: 2, model, score, cost_micros } );
	const groups = evaluationGroups( {
		datasets: [
			{ agent: 'alt', label: 'Alt', dataset: 'default', cases: 3 },
			{ agent: 'seo', label: 'SEO', dataset: 'default', cases: 1 },
		],
		reports: [ report( 'a', 0.5, 1 ), report( 'b', 0.9, 20 ), report( 'c', 0.9, 10 ) ],
	} );

	assert.deepEqual( groups[ 0 ].reports.map( ( one ) => one.model ), [ 'c', 'b', 'a' ] );
	assert.equal( groups[ 0 ].cases, 3 );
	assert.deepEqual( groups[ 1 ].reports, [] );
} );

test( 'a model stopped half way does not rank first', () => {
	const report = ( model, ran, score ) => ( { agent: 'alt', label: 'Alt', dataset: 'default', cases: 10, ran, model, score, cost_micros: 1 } );
	const [ group ] = evaluationGroups( { datasets: [], reports: [ report( 'cut', 1, 1 ), report( 'whole', 10, 0.6 ) ] } );

	assert.deepEqual( group.reports.map( ( one ) => one.model ), [ 'whole', 'cut' ] );
} );

test( 'shares and times are said short', () => {
	assert.equal( percent( 1, 3 ), 33 );
	assert.equal( percent( 0, 0 ), null );
	assert.equal( duration( 42 ), '42 s' );
	assert.equal( duration( 125 ), '2 min 5 s' );
	assert.equal( duration( null ), '—' );
} );
