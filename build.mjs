/*
 * Bundles assets/src into build/. React and the @wordpress packages are the ones
 * WordPress already loads: each import reads the `wp` global, and is listed in
 * build/index.asset.php for the page to enqueue.
 */
import * as esbuild from 'esbuild';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const used = new Set( [ 'element' ] );

const wordpress = {
	name: 'wordpress-globals',
	setup( build ) {
		build.onResolve( { filter: /^@wordpress\// }, ( { path } ) => ( {
			path: path.slice( '@wordpress/'.length ),
			namespace: 'wp',
		} ) );
		build.onLoad( { filter: /.*/, namespace: 'wp' }, ( { path } ) => {
			used.add( path );
			const name = path.replace( /-(\w)/g, ( _, letter ) =>
				letter.toUpperCase()
			);

			return { contents: `module.exports = window.wp.${ name };` };
		} );
	},
};

await esbuild.build( {
	entryPoints: [ 'assets/src/index.js' ],
	outfile: 'build/index.js',
	bundle: true,
	minify: true,
	format: 'iife',
	loader: { '.js': 'jsx' },
	jsxFactory: 'window.wp.element.createElement',
	jsxFragment: 'window.wp.element.Fragment',
	plugins: [ wordpress ],
} );

const version = createHash( 'sha256' )
	.update( readFileSync( 'build/index.js' ) )
	.digest( 'hex' )
	.slice( 0, 20 );
const dependencies = [ ...used ]
	.sort()
	.map( ( name ) => `'wp-${ name }'` )
	.join( ', ' );

writeFileSync(
	'build/index.asset.php',
	`<?php\n\ndeclare(strict_types=1);\n\nreturn ['dependencies' => [${ dependencies }], 'version' => '${ version }'];\n`
);
