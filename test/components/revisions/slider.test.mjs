/** @jest-environment jsdom */
// Compare Revisions' controls: the slider (revisions/slider.js, native range inputs in place of
// revisions.js's jQuery UI slider), Previous and Next, and the Compare any two revisions checkbox.
// Each step loads its diff (`GET revisions/diffs`) and writes the address through the router's
// setAddress() (no router read); Back and Forward (pageState's onAddress) reselect.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { mountPart } from '../../helpers/mount.mjs';
import RevisionsSlider from '../../../site/components/core/revisions/slider.js';
import { DIFFS, answerDiffs, compared, deferred, diff, host, labels, loadContracts, mountRevisions, revision, revisionData, revisionsData, settings, settle } from './data.mjs';

beforeEach( async () => {
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
} );
afterEach( () => {
	jest.restoreAllMocks();
	resetContracts();
} );

const previous = ( wrapper ) => wrapper.find( '.revisions-previous input' );
const next = ( wrapper ) => wrapper.find( '.revisions-next input' );
const handles = ( wrapper ) => wrapper.findAll( '.wp-slider input[type="range"]' );
const diffCalls = () => api.calls.filter( ( call ) => call.route === DIFFS );

/** Moves a range input as the keyboard or the pointer does: its value, `input`, then `change`. */
async function slide( input, value, { commit = true } = {} ) {
	input.element.value = String( value );
	await input.trigger( 'input' );
	if ( commit ) {
		await input.trigger( 'change' );
	}
	await settle();
}

/** Mounts the slider alone; what it emits is recorded in `wrapper.told` (`select`, `select-pair`). */
function mountSlider( props ) {
	const told = { select: [], 'select-pair': [] };
	const wrapper = mountPart( RevisionsSlider, { props: {
		revisions: revisionData(), labels: labels(), compareTwo: false, fromIndex: 2, toIndex: 3, ...props,
		onSelect: ( ...args ) => told.select.push( args ),
		'onSelect-pair': ( ...args ) => told[ 'select-pair' ].push( args ),
	} } );
	wrapper.told = told;
	return wrapper;
}

test( 'slider: one range input over the revisions, the revision\'s date as aria-valuetext, the hidden help', () => {
	const wrapper = mountSlider();
	const [ input ] = handles( wrapper );
	expect( handles( wrapper ) ).toHaveLength( 1 );
	expect( [ input.attributes( 'min' ), input.attributes( 'max' ), input.attributes( 'step' ), input.element.value ] ).toEqual( [ '0', '3', '1', '3' ] );
	expect( input.attributes( 'aria-valuetext' ) ).toBe( revision( 14 ).date );
	expect( input.attributes( 'aria-describedby' ) ).toBe( 'revisions-slider-hidden-help' );
	expect( wrapper.find( 'h2.screen-reader-text' ).text() ).toBe( 'Select a revision' );
	expect( wrapper.find( '#revisions-slider-hidden-help' ).text() ).toBe( 'Change revision by using the left and right arrow keys' );
} );

test( 'slider keyboard: a step (input) selects the revision, the end of the move (change) commits it', async () => {
	const wrapper = mountSlider();
	await slide( handles( wrapper )[ 0 ], 1, { commit: false } );
	await handles( wrapper )[ 0 ].trigger( 'change' );
	expect( wrapper.told.select ).toEqual( [ [ 1, { commit: false } ], [ 1, { commit: true } ] ] );
} );

test( 'slider compare two: two handles, From and To, each with its date; a handle that would meet or cross the other is put back', async () => {
	const wrapper = mountSlider( { compareTwo: true, fromIndex: 0, toIndex: 2 } );
	const [ from, to ] = handles( wrapper );
	expect( [ from.classes(), to.classes() ] ).toEqual( [ [ 'from-handle' ], [ 'to-handle' ] ] );
	expect( [ from.element.value, to.element.value ] ).toEqual( [ '0', '2' ] );
	expect( [ from.attributes( 'aria-valuetext' ), to.attributes( 'aria-valuetext' ) ] ).toEqual( [ revision( 11 ).date, revision( 13 ).date ] );
	expect( from.attributes( 'aria-labelledby' ) ).toBe( 'diff-title-from' );
	await slide( from, 1 );
	expect( wrapper.told[ 'select-pair' ] ).toEqual( [ [ 1, 2, { commit: false } ], [ 1, 2, { commit: true } ] ] );
	await slide( from, 2 );
	// Put back: no pair with From on To; the move's end commits the pair shown.
	expect( wrapper.told[ 'select-pair' ].slice( 2 ) ).toEqual( [ [ 0, 2, { commit: true } ] ] );
	expect( from.element.value ).toBe( '0' );
	await slide( to, 3 );
	expect( wrapper.told[ 'select-pair' ].at( -1 ) ).toEqual( [ 0, 3, { commit: true } ] );
} );

test( 'Previous and Next step through the revisions, Previous disabled at the first and Next at the last', async () => {
	api.respondWith( answerDiffs );
	const wrapper = await mountRevisions();
	expect( [ previous( wrapper ).attributes( 'value' ), next( wrapper ).attributes( 'value' ) ] ).toEqual( [ 'Previous', 'Next' ] );
	expect( [ previous( wrapper ).element.disabled, next( wrapper ).element.disabled ] ).toEqual( [ false, true ] );
	await previous( wrapper ).trigger( 'click' );
	await settle();
	await previous( wrapper ).trigger( 'click' );
	await settle();
	await previous( wrapper ).trigger( 'click' );
	await settle();
	expect( previous( wrapper ).element.disabled ).toBe( true );
	expect( next( wrapper ).element.disabled ).toBe( false );
	expect( handles( wrapper )[ 0 ].element.value ).toBe( '0' );
	await next( wrapper ).trigger( 'click' );
	await settle();
	expect( handles( wrapper )[ 0 ].element.value ).toBe( '1' );
} );

test( 'a step writes revision.php?revision=<id> through setAddress (pushed, no navigation) and loads that diff', async () => {
	api.respondWith( answerDiffs );
	const wrapper = await mountRevisions();
	await previous( wrapper ).trigger( 'click' );
	await settle();
	expect( wrapper.record.addresses ).toEqual( [ '/wp-admin/revision.php?revision=13' ] );
	expect( wrapper.record.navigated ).toEqual( [] );
	// The preload's request: the post and each pair.
	expect( diffCalls()[ 0 ].payload ).toEqual( [ [ 'post', '5' ], [ 'compare[]', '12:13' ], [ 'compare[]', '11:12' ], [ 'compare[]', '0:11' ] ] );
	expect( wrapper.find( '.revisions-diff td.diff-addedline' ).text() ).toContain( 'Content 13' );
} );

test( 'the slider moves by keyboard and by pointer (input, then change): the diff of each position, one address at the end', async () => {
	api.respondWith( answerDiffs );
	const wrapper = await mountRevisions();
	const input = handles( wrapper )[ 0 ];
	await slide( input, 2, { commit: false } );
	await slide( input, 1, { commit: false } );
	expect( wrapper.record.addresses ).toEqual( [] );
	await input.trigger( 'change' );
	await settle();
	expect( wrapper.record.addresses ).toEqual( [ '/wp-admin/revision.php?revision=12' ] );
	expect( diffCalls().flatMap( compared ) ).toEqual( expect.arrayContaining( [ '12:13', '11:12' ] ) );
	expect( wrapper.find( '.revisions-diff td.diff-addedline' ).text() ).toContain( 'Content 12' );
} );

test( 'the diff already loaded is shown with no request; the neighbours are preloaded once, closest first', async () => {
	api.respondWith( answerDiffs );
	const wrapper = await mountRevisions();
	// The initial pair came with the page; the preload asks for the others in one request.
	expect( diffCalls().map( compared ) ).toEqual( [ [ '12:13', '11:12', '0:11' ] ] );
	await previous( wrapper ).trigger( 'click' );
	await settle();
	expect( diffCalls() ).toHaveLength( 1 );
	expect( wrapper.find( '.revisions-diff td.diff-addedline' ).text() ).toContain( 'Content 13' );
} );

test( 'while a diff loads the frame shows loading; an answer for a position left is not shown', async () => {
	const pending = deferred();
	api.respondWith( async ( method, route, payload ) => ( compared( { payload } ).includes( '12:13' ) && compared( { payload } ).length === 1 ? pending.promise : [] ) );
	const wrapper = await mountRevisions( revisionsData( { settings: settings( { revisionData: revisionData() } ) } ) );
	await previous( wrapper ).trigger( 'click' );
	await settle();
	expect( wrapper.find( '.revisions' ).classes() ).toContain( 'loading' );
	expect( wrapper.find( '.revisions .loading-indicator .spinner' ).exists() ).toBe( true );
	await next( wrapper ).trigger( 'click' );
	await settle();
	expect( wrapper.find( '.revisions' ).classes() ).not.toContain( 'loading' );
	pending.resolve( [ diff( '12:13' ) ] );
	await settle();
	expect( wrapper.find( '.revisions-diff td.diff-addedline' ).text() ).toContain( 'Content 14' );
} );

test( 'Compare any two revisions: two handles, the address from=&to=, Previous and Next gone; unchecking returns to one', async () => {
	api.respondWith( answerDiffs );
	const wrapper = await mountRevisions();
	const box = wrapper.find( '.revision-toggle-compare-mode input.compare-two-revisions' );
	expect( wrapper.find( '.revision-toggle-compare-mode label' ).text() ).toBe( 'Compare any two revisions' );
	box.element.checked = true;
	await box.trigger( 'change' );
	await settle();
	expect( wrapper.find( '.revisions' ).classes() ).toContain( 'comparing-two-revisions' );
	expect( handles( wrapper ) ).toHaveLength( 2 );
	expect( wrapper.find( '.revisions-buttons' ).exists() ).toBe( false );
	expect( wrapper.record.addresses ).toEqual( [ '/wp-admin/revision.php?from=13&to=14' ] );
	await slide( handles( wrapper )[ 0 ], 0 );
	expect( wrapper.record.addresses.at( -1 ) ).toBe( '/wp-admin/revision.php?from=11&to=14' );
	expect( diffCalls().flatMap( compared ) ).toContain( '11:14' );
	box.element.checked = false;
	await box.trigger( 'change' );
	await settle();
	expect( handles( wrapper ) ).toHaveLength( 1 );
	expect( wrapper.record.addresses.at( -1 ) ).toBe( '/wp-admin/revision.php?revision=14' );
} );

test( 'Compare any two revisions is not offered with fewer than three revisions, as revisions.js', async () => {
	api.respondWith( answerDiffs );
	const two = [ revision( 13 ), revision( 14, { current: true, restore: null } ) ];
	const wrapper = await mountRevisions( revisionsData( { settings: settings( { revisionData: two, revisionIds: [ 13, 14 ] } ) } ) );
	expect( wrapper.find( '.revision-toggle-compare-mode' ).exists() ).toBe( false );
} );

test( 'compare-two from the page data: ?from=&to= opens with two handles and the box checked', async () => {
	api.respondWith( answerDiffs );
	const wrapper = await mountRevisions( revisionsData( { settings: settings( { from: 11, compareTwoMode: 1, diffData: [ diff( '11:14' ) ] } ) } ) );
	expect( wrapper.find( 'input.compare-two-revisions' ).element.checked ).toBe( true );
	expect( handles( wrapper ).map( ( input ) => input.element.value ) ).toEqual( [ '0', '3' ] );
	expect( diffCalls() ).toEqual( [] );
} );

test( 'Back and Forward (onAddress) reselect the revision of the address, with no address written and no navigation', async () => {
	api.respondWith( answerDiffs );
	const wrapper = await mountRevisions();
	await previous( wrapper ).trigger( 'click' );
	await settle();
	await previous( wrapper ).trigger( 'click' );
	await settle();
	expect( wrapper.record.addresses ).toEqual( [ '/wp-admin/revision.php?revision=13', '/wp-admin/revision.php?revision=12' ] );
	wrapper.record.handler( '/wp-admin/revision.php?revision=13' );
	await settle();
	expect( handles( wrapper )[ 0 ].element.value ).toBe( '2' );
	expect( wrapper.find( '.revisions-diff td.diff-addedline' ).text() ).toContain( 'Content 13' );
	wrapper.record.handler( '/wp-admin/revision.php?from=11&to=13' );
	await settle();
	expect( handles( wrapper ).map( ( input ) => input.element.value ) ).toEqual( [ '0', '2' ] );
	expect( wrapper.find( 'input.compare-two-revisions' ).element.checked ).toBe( true );
	expect( wrapper.record.addresses ).toHaveLength( 2 );
	expect( wrapper.record.navigated ).toEqual( [] );
	// An address that names no revision of the page changes nothing.
	wrapper.record.handler( '/wp-admin/revision.php?revision=99' );
	await settle();
	expect( handles( wrapper ).map( ( input ) => input.element.value ) ).toEqual( [ '0', '2' ] );
	wrapper.unmount();
	expect( wrapper.record.removed ).toBe( 1 );
} );

test( 'without setAddress (no router) a step still selects and loads, and writes no address', async () => {
	api.respondWith( answerDiffs );
	const wrapper = await mountRevisions( revisionsData(), host( { setAddress: false } ) );
	await previous( wrapper ).trigger( 'click' );
	await settle();
	expect( handles( wrapper )[ 0 ].element.value ).toBe( '2' );
	expect( wrapper.record.addresses ).toEqual( [] );
} );
