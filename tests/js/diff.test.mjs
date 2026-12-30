import assert from 'node:assert/strict';
import { test } from 'node:test';
import { changedFields, diffLines } from '../../assets/src/diff.js';

const marks = ( before, after ) =>
	diffLines( before, after ).map(
		( line ) => ( { same: ' ', removed: '-', added: '+' } )[ line.kind ] + line.text
	);

test( 'lines kept, removed and added', () => {
	assert.deepEqual( marks( 'a\nb\nc', 'a\nB\nc\nd' ), [
		' a',
		'-b',
		'+B',
		' c',
		'+d',
	] );
} );

test( 'a text too long is not compared line by line', () => {
	assert.equal( diffLines( 'x\n'.repeat( 2000 ), 'y' ), null );
} );

test( 'only the fields that change are listed', () => {
	assert.deepEqual(
		changedFields( {
			before: { title: 'Old', status: 'draft' },
			after: { title: 'New', status: 'draft', terms: [ 1 ] },
		} ),
		[
			{ name: 'title', before: 'Old', after: 'New' },
			{ name: 'terms', before: '', after: '[\n  1\n]' },
		]
	);
} );

test( 'a removal keeps what was there', () => {
	assert.deepEqual( changedFields( { before: { title: 'Old' }, after: null } ), [
		{ name: 'title', before: 'Old', after: '' },
	] );
} );
