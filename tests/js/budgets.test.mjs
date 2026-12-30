import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	alerts,
	budgetUse,
	priceChange,
	siteChanges,
} from '../../assets/src/format.js';

const data = {
	alert_percent: 80,
	site: { source: 'none', cap_micros: null },
};

test( 'only what changed of the budget of the site is sent', () => {
	assert.deepEqual( siteChanges( data, '', '80' ), {} );
	assert.deepEqual( siteChanges( data, '12,5', '60' ), {
		alert_percent: 60,
		site_monthly_micros: 12_500_000,
	} );
	assert.equal( siteChanges( data, 'ten', '80' ), null );
	assert.equal( siteChanges( data, '', '0' ), null );
} );

test( 'a budget set in code is not sent', () => {
	const locked = { ...data, site: { source: 'code', cap_micros: 5 } };

	assert.deepEqual( siteChanges( locked, '99', '80' ), {} );
} );

test( 'a price is sent once it has an input and an output', () => {
	const row = { model: 'p/m', price: null };

	assert.equal( priceChange( row, { input: '1', output: '', cached: '' } ), null );
	assert.deepEqual( priceChange( row, { input: '1', output: '5', cached: '' } ), {
		model: 'p/m',
		input_micros: 1_000_000,
		output_micros: 5_000_000,
		cached_input_micros: null,
	} );
} );

test( 'an unchanged price is not sent', () => {
	const row = {
		model: 'p/m',
		price: {
			input_micros: 1_000_000,
			output_micros: 5_000_000,
			cached_input_micros: null,
		},
	};

	assert.equal(
		priceChange( row, { input: '1', output: '5', cached: '' } ),
		null
	);
} );

test( 'the warning starts at the share the site chose', () => {
	const month = { spent_micros: 50, reserved_micros: 0, cap_micros: 100 };

	assert.equal( budgetUse( month ).near, false );
	assert.equal( budgetUse( month, 50 ).near, true );
	assert.deepEqual(
		alerts( { stopped: false, runs: {}, month, alert_percent: 50 }, [] ),
		[ { kind: 'site_budget' } ]
	);
} );
