/*
 * Bundles assets/src into build/. React and the @wordpress packages are the ones
 * WordPress already loads: each import reads the `wp` global, and is listed in
 * build/index.asset.php for the page to enqueue.
 */
import * as esbuild from 'esbuild';
import { createHash } from 'node:crypto';
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';

const used = new Set( [ 'element' ] );

// What WordPress registers as a script and exposes on `wp`. Anything else would
// build, and be undefined in the browser.
const provided = new Set( [ 'api-fetch', 'components', 'element', 'i18n' ] );

const wordpress = {
	name: 'wordpress-globals',
	setup( build ) {
		build.onResolve( { filter: /^@wordpress\// }, ( { path } ) => ( {
			path: path.slice( '@wordpress/'.length ),
			namespace: 'wp',
		} ) );
		build.onLoad( { filter: /.*/, namespace: 'wp' }, ( { path } ) => {
			if ( ! provided.has( path ) ) {
				return {
					errors: [
						{
							text: `@wordpress/${ path } is not one WordPress is known to load.`,
						},
					],
				};
			}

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

// Mermaid, for the Missions page only.
await esbuild.build( {
	entryPoints: [ 'assets/src/diagram.js' ],
	outfile: 'build/diagram.js',
	bundle: true,
	minify: true,
	format: 'iife',
	legalComments: 'inline',
} );
copyFileSync(
	'node_modules/@mermaid-js/mermaid-base/LICENSE',
	'build/diagram.LICENSE.txt'
);

const version = createHash( 'sha256' )
	.update( readFileSync( 'build/index.js' ) )
	.update( readFileSync( 'build/index.css' ) )
	.update( readFileSync( 'build/diagram.js' ) )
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
