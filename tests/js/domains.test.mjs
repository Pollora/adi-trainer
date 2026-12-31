import assert from 'node:assert/strict';
import { test } from 'node:test';
import { domains } from '../../assets/src/format.js';

test( 'domains are read one a line, from addresses too', () => {
	assert.deepEqual(
		domains( 'Example.com\nhttps://docs.example.org/page?x=1\n\nexample.com, cdn.test:8080' ),
		[ 'example.com', 'docs.example.org', 'cdn.test' ]
	);
	assert.deepEqual( domains( '  ' ), [] );
} );
