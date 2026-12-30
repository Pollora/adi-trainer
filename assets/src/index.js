import { createRoot } from '@wordpress/element';
import { App } from './app';
import './style.css';

const root = document.getElementById( 'adi-trainer-app' );

if ( root ) {
	createRoot( root ).render(
		<App screen={ root.dataset.screen } can={ window.adiTrainer ?? {} } />
	);
}
