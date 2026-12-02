/** @jest-environment jsdom */
// All Sites (core/sites): what plugins print in the two table navigations
// (manage_sites_extra_tablenav) runs top first, then bottom, as classic prints them, also when the
// bottom navigation's implementation is ready first (each navigation is its own Contracted).
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { SCREEN_ASSETS } from '../../../site/kit/LegacyHtml.js';
import { loadContracts, mountSites, settle, sitesData } from './data.mjs';

beforeEach( async () => {
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
} );
afterEach( () => {
	delete window.__navOrder;
	jest.restoreAllMocks();
	resetContracts();
} );

const nav = ( which ) => ( { html: '<span class="acme-nav">Extra ' + which + '</span><script>window.__navOrder = ( window.__navOrder || [] ).concat( "' + which + '" );</script>', error: false } );

test( 'the top navigation\'s scripts run before the bottom one\'s when the bottom navigation is shown first', async () => {
	let releaseTop;
	const topHeld = new Promise( ( done ) => {
		releaseTop = done;
	} );
	const resolve = contracts.resolve.bind( contracts );
	let navCalls = 0;
	// The first core/list-table-nav resolution (the top navigation's) settles last.
	jest.spyOn( contracts, 'resolve' ).mockImplementation( async ( id, options ) => {
		const result = await resolve( id, options );
		if ( id === 'core/list-table-nav' && ++navCalls === 1 ) {
			await topHeld;
		}
		return result;
	} );
	let screenReady;
	const ready = new Promise( ( done ) => {
		screenReady = done;
	} );
	const extraNav = { restrict: null, after: { top: nav( 'top' ), bottom: nav( 'bottom' ) } };
	const wrapper = await mountSites( sitesData( { extraNav } ), undefined, { [ SCREEN_ASSETS ]: { ready: () => ready } } );
	expect( wrapper.find( '.tablenav.bottom .acme-nav' ).exists() ).toBe( true );
	expect( wrapper.find( '.tablenav.top' ).exists() ).toBe( false );
	releaseTop();
	await settle();
	expect( wrapper.find( '.tablenav.top .acme-nav' ).text() ).toBe( 'Extra top' );
	screenReady();
	await settle();
	expect( window.__navOrder ).toEqual( [ 'top', 'bottom' ] );
} );
