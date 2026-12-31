/*!
 * Draws a diagram with Mermaid, for the Missions page only: a file of its own,
 * so that no other screen carries it.
 *
 * @license Mermaid, MIT, Copyright (c) 2014 - 2026 Knut Sveidqvist. The text of
 * the licence is in build/diagram.LICENSE.txt.
 */
import mermaid from '@mermaid-js/mermaid-base';
import { flowchart } from '@mermaid-js/diagram-flowchart';

let ready;
let count = 0;

const prepare = async () => {
	const styles = window.getComputedStyle( document.body );
	const accent =
		styles.getPropertyValue( '--wp-admin-theme-color' ).trim() || '#3858e9';

	await mermaid.registerPlugins( [ flowchart ] );
	mermaid.initialize( {
		startOnLoad: false,
		// Labels are shown as text: nothing in them runs or links.
		securityLevel: 'strict',
		theme: 'base',
		htmlLabels: false,
		fontFamily: styles.fontFamily,
		themeVariables: {
			primaryColor: '#ffffff',
			primaryBorderColor: accent,
			primaryTextColor: '#1e1e1e',
			lineColor: '#8c8f94',
		},
	} );
};

window.adiTrainerDiagram = async ( source ) => {
	ready ??= prepare();
	await ready;
	count += 1;

	return ( await mermaid.render( `adit-diagram-${ count }`, source ) ).svg;
};
