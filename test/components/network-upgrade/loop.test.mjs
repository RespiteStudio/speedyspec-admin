/** @jest-environment jsdom */
// Upgrade Network's batch loop (core/network-upgrade): the pure reducer (network-upgrade/loop.js)
// and the page driving it, as wp-admin/network/upgrade.php's `upgrade.php?action=upgrade&n=`
// pages do (:53-136): Upgrade Network posts `{ offset: 0 }`, then each answer's next offset until
// one is done ("All done!"); the sites listed as text; the route's failure stops the loop with
// classic's warning; a request that got no answer says so and offers Next Sites, which resumes at
// the same offset.
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { initial, failureOf, next, running } from '../../../site/components/core/network-upgrade/loop.js';
import { BATCH_ROUTE, FAILURE, apiError, batch, batchFailure, host, loadContracts, mountUpgrade, settle, site, upgradeData } from './data.mjs';

const bodyClass = document.body.className;

beforeEach( async () => {
	api.reset();
	await loadContracts();
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
} );
afterEach( () => {
	document.body.className = bodyClass;
	document.body.innerHTML = '';
	delete window.__ranUrl;
	jest.restoreAllMocks();
	resetContracts();
} );

/** Answers the batches by offset: `answers[ offset ]` (an answer, or an Error to throw). */
function answerBatches( answers ) {
	api.respondWith( async ( method, route, payload ) => {
		const answer = answers[ payload?.offset ];
		if ( answer instanceof Error ) {
			throw answer;
		}
		return answer;
	} );
}

const listed = ( wrapper ) => wrapper.findAll( '.wp-admin-network-upgrade ul li' ).map( ( li ) => li.text() );

describe( 'loop.js', () => {
	test( 'batches until done: each answer appends its sites and moves to its next offset; done stops', () => {
		let state = initial();
		expect( state ).toEqual( { offset: 0, sites: [], done: false, failure: null, stalled: false } );
		expect( running( state ) ).toBe( true );
		state = next( state, batch( 1, 5, 5 ) );
		expect( [ state.offset, state.sites.map( ( s ) => s.id ), state.done, running( state ) ] ).toEqual( [ 5, [ 1, 2, 3, 4, 5 ], false, true ] );
		state = next( state, batch( 6, 7, 10 ) );
		expect( [ state.offset, state.sites.map( ( s ) => s.id ), state.done ] ).toEqual( [ 10, [ 1, 2, 3, 4, 5, 6, 7 ], false ] );
		const done = next( state, batch( 8, 7, null ) );
		expect( [ done.offset, done.sites, done.done, done.failure, running( done ) ] ).toEqual( [ 10, state.sites, true, null, false ] );
		// The given state is not changed.
		expect( state.done ).toBe( false );
	} );

	test( 'stops: a failure answer stores its markup with the sites requested; no answer stalls at the same offset', () => {
		const state = next( initial(), batch( 1, 5, 5 ) );
		const failed = next( state, failureOf( batchFailure( [ site( 6 ) ] ) ) );
		expect( [ failed.failure, failed.sites.map( ( s ) => s.id ), failed.done, failed.offset, running( failed ) ] ).toEqual( [ FAILURE, [ 1, 2, 3, 4, 5, 6 ], false, 5, false ] );

		// Any other error is no answer: the loop stalls where it was.
		expect( failureOf( apiError( 'Fixture failure.' ) ) ).toBeNull();
		expect( failureOf( null ) ).toBeNull();
		const stalled = next( state, null );
		expect( [ stalled.stalled, stalled.offset, stalled.sites, stalled.failure, running( stalled ) ] ).toEqual( [ true, 5, state.sites, null, false ] );
		// An answer that names no next offset and is not done cannot go on either.
		expect( next( state, { sites: [], next: null, done: false } ).stalled ).toBe( true );
		// Sites are kept as given text.
		expect( next( initial(), { sites: [ { id: 2, url: 7 }, 'junk', null ], next: 5, done: false } ).sites ).toEqual( [ { id: 2, url: '7' } ] );
	} );
} );

describe( 'the page', () => {
	test( 'batches until done: Upgrade Network posts offset 0, then each next offset; the sites are listed, then All done!', async () => {
		answerBatches( { 0: batch( 1, 5, 5 ), 5: batch( 6, 7, 10 ), 10: batch( 8, 7, null ) } );
		const wrapper = await mountUpgrade( upgradeData( { needsUpdate: true } ) );
		await wrapper.find( '.wp-admin-network-upgrade button.button-primary' ).trigger( 'click' );
		await settle( 20 );
		expect( api.calls.map( ( call ) => [ call.method, call.route, call.payload ] ) ).toEqual( [
			[ 'POST', BATCH_ROUTE, { offset: 0 } ],
			[ 'POST', BATCH_ROUTE, { offset: 5 } ],
			[ 'POST', BATCH_ROUTE, { offset: 10 } ],
		] );
		expect( listed( wrapper ) ).toEqual( [ 1, 2, 3, 4, 5, 6, 7 ].map( ( id ) => site( id ).url ) );
		expect( wrapper.find( '.wp-admin-network-upgrade p.wp-admin-network-upgrade-done' ).text() ).toBe( 'All done!' );
		// The start screen is gone, as classic's upgrade pages show only the list.
		expect( wrapper.find( 'button.button-primary' ).exists() ).toBe( false );
		expect( wrapper.text() ).not.toContain( 'Database Update Required' );
		expect( wrapper.text() ).not.toContain( 'Next Sites' );
	} );

	test( 'stops: the route\'s failure shows classic\'s warning after the sites requested, and nothing more is posted', async () => {
		answerBatches( { 0: batchFailure( [ site( 1 ) ] ), 5: batch( 6, 7, null ) } );
		const wrapper = await mountUpgrade();
		await wrapper.find( 'button.button-primary' ).trigger( 'click' );
		await settle( 20 );
		expect( api.calls.map( ( call ) => call.payload ) ).toEqual( [ { offset: 0 } ] );
		expect( listed( wrapper ) ).toEqual( [ site( 1 ).url ] );
		const failure = wrapper.find( '.wp-admin-network-upgrade-failure' );
		expect( failure.classes() ).toEqual( expect.arrayContaining( [ 'notice', 'notice-error' ] ) );
		expect( failure.text() ).toBe( 'Warning! Problem updating http://example.org/b/. Your server may not be able to connect to sites running on it. Error message: Fixture: no route to host.' );
		expect( failure.find( 'em' ).text() ).toBe( 'Fixture: no route to host.' );
		expect( wrapper.find( '.wp-admin-network-upgrade-done' ).exists() ).toBe( false );
		expect( wrapper.text() ).not.toContain( 'Next Sites' );
	} );

	test( 'stops: a request with no answer says WordPress\'s message in a page notice and offers Next Sites, which resumes at the same offset', async () => {
		const record = host();
		let failing = true;
		api.respondWith( async ( method, route, payload ) => {
			if ( 5 === payload.offset && failing ) {
				failing = false;
				throw apiError( 'Fixture failure.' );
			}
			return { 0: batch( 1, 5, 5 ), 5: batch( 6, 7, 10 ), 10: batch( 8, 7, null ) }[ payload.offset ];
		} );
		const wrapper = await mountUpgrade( upgradeData(), record );
		await wrapper.find( 'button.button-primary' ).trigger( 'click' );
		await settle( 20 );
		expect( api.calls.map( ( call ) => call.payload.offset ) ).toEqual( [ 0, 5 ] );
		expect( record.notices.map( ( notice ) => [ notice.type, notice.message ] ) ).toEqual( [ [ 'error', 'Fixture failure.' ] ] );
		expect( listed( wrapper ) ).toHaveLength( 5 );
		const resume = wrapper.find( 'button.wp-admin-network-upgrade-next' );
		expect( resume.text() ).toBe( 'Next Sites' );
		expect( resume.classes() ).toContain( 'button' );

		await resume.trigger( 'click' );
		await settle( 20 );
		expect( api.calls.map( ( call ) => call.payload.offset ) ).toEqual( [ 0, 5, 5, 10 ] );
		expect( listed( wrapper ) ).toHaveLength( 7 );
		expect( wrapper.find( '.wp-admin-network-upgrade-done' ).text() ).toBe( 'All done!' );
		expect( wrapper.find( 'button.wp-admin-network-upgrade-next' ).exists() ).toBe( false );
	} );

	test( 'a site URL holding markup is listed as text', async () => {
		const evil = 'http://example.org/?detached=<img src=x onerror="window.__ranUrl=1"> {{ 7 * 7 }}';
		answerBatches( { 0: { sites: [ { id: 1, url: evil } ], next: 5, done: false }, 5: batch( 2, 1, null ) } );
		const wrapper = await mountUpgrade();
		await wrapper.find( 'button.button-primary' ).trigger( 'click' );
		await settle( 20 );
		expect( listed( wrapper ) ).toEqual( [ evil ] );
		expect( wrapper.find( '.wp-admin-network-upgrade ul img' ).exists() ).toBe( false );
		expect( window.__ranUrl ).toBeUndefined();
	} );
} );

describe( 'focus and announcement (classic loads a new page per batch)', () => {
	const result = ( wrapper ) => wrapper.find( '.wp-admin-network-upgrade[aria-busy]' );

	test( 'Upgrade Network moves focus to the list as the button goes; All done! is said', async () => {
		const record = host();
		answerBatches( { 0: batch( 1, 5, 5 ), 5: batch( 6, 5, null ) } );
		const wrapper = await mountUpgrade( upgradeData(), record );
		const button = wrapper.find( 'button.button-primary' );
		button.element.focus();
		await button.trigger( 'click' );
		await settle( 20 );
		expect( result( wrapper ).attributes( 'tabindex' ) ).toBe( '-1' );
		expect( document.activeElement ).toBe( result( wrapper ).element );
		expect( record.spoken ).toEqual( [ 'All done!' ] );
	} );

	test( 'the route\'s failure is said as its text', async () => {
		const record = host();
		answerBatches( { 0: batchFailure( [ site( 1 ) ] ) } );
		const wrapper = await mountUpgrade( upgradeData(), record );
		await wrapper.find( 'button.button-primary' ).trigger( 'click' );
		await settle( 20 );
		expect( document.activeElement ).toBe( result( wrapper ).element );
		expect( record.spoken ).toEqual( [ 'Warning! Problem updating http://example.org/b/. Your server may not be able to connect to sites running on it. Error message: Fixture: no route to host.' ] );
	} );

	test( 'Next Sites moves focus back to the list as it goes; the end is said once', async () => {
		const record = host();
		let failing = true;
		api.respondWith( async ( method, route, payload ) => {
			if ( 5 === payload.offset && failing ) {
				failing = false;
				throw apiError( 'Fixture failure.' );
			}
			return { 0: batch( 1, 5, 5 ), 5: batch( 6, 5, null ) }[ payload.offset ];
		} );
		const wrapper = await mountUpgrade( upgradeData(), record );
		await wrapper.find( 'button.button-primary' ).trigger( 'click' );
		await settle( 20 );
		// The stall is said by the page notice.
		expect( record.spoken ).toEqual( [ 'Fixture failure.' ] );
		const resume = wrapper.find( 'button.wp-admin-network-upgrade-next' );
		resume.element.focus();
		await resume.trigger( 'click' );
		await settle( 20 );
		expect( document.activeElement ).toBe( result( wrapper ).element );
		expect( record.spoken ).toEqual( [ 'Fixture failure.', 'All done!' ] );
	} );

	test( 'a second press of the gone Upgrade Network button starts nothing: one loop, its sites kept', async () => {
		const pending = {};
		api.respondWith( ( method, route, payload ) => new Promise( ( resolve ) => {
			pending[ payload.offset ] = resolve;
		} ) );
		const wrapper = await mountUpgrade();
		const button = wrapper.find( 'button.button-primary' );
		await button.trigger( 'click' );
		pending[ 0 ]( batch( 1, 5, 5 ) );
		await settle( 20 );
		expect( listed( wrapper ) ).toHaveLength( 5 );
		// The button left the page with the first press; its handler still runs if it is pressed again.
		await button.trigger( 'click' );
		pending[ 5 ]( batch( 6, 5, null ) );
		await settle( 20 );
		expect( api.calls.map( ( call ) => call.payload.offset ) ).toEqual( [ 0, 5 ] );
		expect( listed( wrapper ) ).toHaveLength( 5 );
		expect( wrapper.find( '.wp-admin-network-upgrade-done' ).text() ).toBe( 'All done!' );
	} );
} );
