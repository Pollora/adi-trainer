import assert from 'node:assert/strict';
import { test } from 'node:test';
import { diagramSource, stepState } from '../../assets/src/format.js';

test( 'a step held for an approval says so', () => {
	assert.equal(
		stepState( { status: 'running', run: { status: 'awaiting_approval' } } ),
		'approval'
	);
	assert.equal( stepState( { status: 'running', run: { status: 'running' } } ), 'running' );
	assert.equal( stepState( { status: 'waiting', run: null } ), 'waiting' );
} );

test( 'the diagram is coloured by where each step stands', () => {
	const source = diagramSource( 'graph TD\n', [
		{ status: 'done' },
		{ status: 'done' },
		{ status: 'waiting' },
		{ status: 'pending' },
	] );

	assert.equal( source.match( /classDef done /g ).length, 1 );
	assert.match( source, /classDef waiting .+\n/ );
	assert.match( source, / {4}class s0 done\n {4}class s1 done\n {4}class s2 waiting\n$/ );
	assert.doesNotMatch( source, /s3/ );
} );
