/** @jest-environment jsdom */
// The Info tab's directory sizes (site-health/sizes.js and the page's flow), as site-health.js's
// getDirectorySizes() and updateDirSizes() fill them: the copy text with each `<name>: loading...`
// replaced, the size cells, the spinner, the "please wait" announcement after 3 seconds and the
// stored score shown at once (recalculateProgression() on load) and again after classic's delay
// when the sizes were slow; with the route failing, the markers stay.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { sizeCells, withSizes } from '../../../site/components/core/site-health/sizes.js';
import { COPY_TEXT, DIRECTORY_SIZES, PATHS_SIZES, WP_CORE, apiError, infoData, loadContracts, mountSiteHealth, scored, settle } from './data.mjs';

const SIZES_ROUTE = 'wp-site-health/v1/directory-sizes';
const WAIT_TEXT = 'Running additional tests... please wait.';
const GOOD_TEXT = 'All site health tests have finished running. Your site is looking good.';
const bodyClass = document.body.className;
let answerSizes;

beforeEach( async () => {
	api.reset();
	answerSizes = async () => DIRECTORY_SIZES;
	api.respondWith( async ( method, route ) => ( route === SIZES_ROUTE ? answerSizes() : {} ) );
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
} );
afterEach( () => {
	document.body.className = bodyClass;
	jest.useRealTimers();
	resetContracts();
} );

// The page's timers and Date are faked; promises and Vue's updates still run.
const fakeTimers = () => jest.useFakeTimers( { doNotFake: [ 'nextTick', 'setImmediate', 'queueMicrotask' ] } );
const cells = ( wrapper ) => Object.fromEntries( wrapper.findAll( '#health-check-accordion-block-wp-paths-sizes td[class]' ).map( ( td ) => [ td.attributes( 'class' ), td.text() ] ) );
const spinner = ( wrapper ) => wrapper.find( '#health-check-section-wp-paths-sizes span.health-check-wp-paths-sizes.spinner' );
const ring = ( wrapper ) => wrapper.find( '.site-health-progress-wrapper' );
// The offset of the stored counts' score (infoData(): 18 good, 3 recommended).
const STORED_OFFSET = 'stroke-dashoffset: ' + scored( { good: 18, recommended: 3, critical: 0 } ).progress.dashOffset + 'px;';
const GREEN = [ 'health-check-title-section', 'site-health-progress-wrapper', 'green', 'hide-if-no-js' ];
/** The ring as it shows: its classes, the offset of its bar, its label. */
const shown = ( wrapper ) => [ ring( wrapper ).classes(), ring( wrapper ).find( 'circle#bar' ).attributes( 'style' ), ring( wrapper ).find( '.site-health-progress-label' ).text() ];

test( 'copy text: each <name>: loading... takes the debug text, else the size; the first marker of each name, as String.replace()', () => {
	const text = withSizes( COPY_TEXT + '\nwordpress_size: loading...', {
		...DIRECTORY_SIZES,
		uploads_size: { size: '1.00 MB' },
		database_size: { raw: 0 },
		total_size: { size: 'The directory does not exist.', debug: 'directory not found' },
	} );
	expect( text ).toBe( '`\n### wp-core ###\n\nversion: 7.0\nsite_language: en_US\n\n### wp-paths-sizes ###\n\nwordpress_path: /var/www/src\nwordpress_size: 52.31 MB (54850124 bytes)\nuploads_size: 1.00 MB\ndatabase_size: loading...\ntotal_size: directory not found\n`\nwordpress_size: loading...' );
} );

test( 'copy text: replacement patterns in a size are read as String.replace() reads them, as classic', () => {
	expect( withSizes( 'a\nuploads_size: loading...\n', { uploads_size: { debug: '$& x' } } ) ).toBe( 'a\nuploads_size: uploads_size: loading... x\n' );
} );

test( 'no sizes: without an answer, or with one that is not an object, the copy text is as given', () => {
	expect( [ withSizes( COPY_TEXT, null ), withSizes( COPY_TEXT, [ 1 ] ), withSizes( COPY_TEXT, {} ), withSizes( undefined, DIRECTORY_SIZES ) ] ).toEqual( [ COPY_TEXT, COPY_TEXT, COPY_TEXT, '' ] );
} );

test( 'sizeCells: the size of each entry that has one', () => {
	expect( sizeCells( { ...DIRECTORY_SIZES, uploads_size: { debug: 'x' }, fonts_size: { size: '' }, odd: 'nope' } ) ).toEqual( { wordpress_size: '52.31 MB', database_size: '2.69 MB', total_size: '56.00 MB' } );
	expect( [ sizeCells( null ), sizeCells( 'x' ) ] ).toEqual( [ {}, {} ] );
} );

test( 'sizes: requested from core\'s route with _locale=user; the cells take their sizes and the spinner hides; the stored score, shown on load, is not shown again when they came within 3 seconds', async () => {
	const wrapper = await mountSiteHealth( infoData() );
	expect( api.calls.map( ( call ) => [ call.method, call.route, call.payload ] ) ).toEqual( [ [ 'GET', SIZES_ROUTE, { _locale: 'user' } ] ] );
	expect( cells( wrapper ) ).toEqual( { wordpress_size: '52.31 MB', uploads_size: '1.00 MB', database_size: '2.69 MB', total_size: '56.00 MB' } );
	expect( spinner( wrapper ).attributes( 'style' ) ).toContain( 'visibility: hidden' );
	expect( ring( wrapper ).classes( 'green' ) ).toBe( true );
	expect( wrapper.record.spoken ).toEqual( [ GOOD_TEXT ] );
} );

test( 'sizes: the stored score shows as soon as the tab loads, before the sizes answer, as recalculateProgression() on load', async () => {
	answerSizes = () => new Promise( () => {} );
	const wrapper = await mountSiteHealth( infoData() );
	expect( [ spinner( wrapper ).attributes( 'style' ) ?? '', ...shown( wrapper ), wrapper.record.spoken ] ).toEqual( [ '', GREEN, STORED_OFFSET, 'Good', [ GOOD_TEXT ] ] );
} );

test( 'sizes: while the sizes are loading the spinner shows and the cells say Loading…', async () => {
	answerSizes = () => new Promise( () => {} );
	const wrapper = await mountSiteHealth( infoData() );
	expect( [ spinner( wrapper ).exists(), spinner( wrapper ).attributes( 'style' ) ?? '', cells( wrapper ).wordpress_size ] ).toEqual( [ true, '', 'Loading…' ] );
} );

test( 'sizes: after 3 seconds "please wait" is spoken; an answer at 4 seconds shows the stored score again 2.5 seconds later (6.5 s in all)', async () => {
	fakeTimers();
	let release;
	answerSizes = () => new Promise( ( resolve ) => {
		release = () => resolve( DIRECTORY_SIZES );
	} );
	const wrapper = await mountSiteHealth( infoData() );
	expect( [ ring( wrapper ).classes(), wrapper.record.spoken ] ).toEqual( [ GREEN, [ GOOD_TEXT ] ] );
	await jest.advanceTimersByTimeAsync( 3000 );
	expect( wrapper.record.spoken ).toEqual( [ GOOD_TEXT, WAIT_TEXT ] );
	await jest.advanceTimersByTimeAsync( 1000 );
	release();
	await settle();
	expect( [ spinner( wrapper ).attributes( 'style' ), ring( wrapper ).classes( 'green' ) ] ).toEqual( [ 'visibility: hidden;', true ] );
	await jest.advanceTimersByTimeAsync( 2499 );
	expect( wrapper.record.spoken ).toEqual( [ GOOD_TEXT, WAIT_TEXT ] );
	await jest.advanceTimersByTimeAsync( 1 );
	expect( [ ring( wrapper ).classes(), wrapper.find( '.site-health-progress-label' ).text(), wrapper.record.spoken ] ).toEqual( [
		GREEN,
		'Good',
		[ GOOD_TEXT, WAIT_TEXT, GOOD_TEXT ],
	] );
} );

test( 'sizes: an answer after more than 6 seconds shows the stored score at once', async () => {
	fakeTimers();
	let release;
	answerSizes = () => new Promise( ( resolve ) => {
		release = () => resolve( DIRECTORY_SIZES );
	} );
	const wrapper = await mountSiteHealth( infoData() );
	await jest.advanceTimersByTimeAsync( 7000 );
	release();
	await settle();
	await jest.advanceTimersByTimeAsync( 0 );
	expect( ring( wrapper ).classes( 'green' ) ).toBe( true );
} );

test( 'no sizes: a failed sizes request keeps "Loading…" in the cells and the markers in the copy text; the spinner hides', async () => {
	answerSizes = async () => {
		throw apiError( 'Directory sizes could not be returned.' );
	};
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
	const wrapper = await mountSiteHealth( infoData() );
	expect( [ cells( wrapper ).total_size, spinner( wrapper ).attributes( 'style' ), ring( wrapper ).classes( 'green' ) ] ).toEqual( [ 'Loading…', 'visibility: hidden;', true ] );
} );

test( 'no sizes: without the Directories and Sizes section (a network), nothing is requested and the stored score shows at once, spoken once', async () => {
	const wrapper = await mountSiteHealth( infoData( {}, { sections: [ WP_CORE ], sizes: false } ) );
	expect( [ api.calls.length, ...shown( wrapper ), wrapper.record.spoken ] ).toEqual( [ 0, GREEN, STORED_OFFSET, 'Good', [ GOOD_TEXT ] ] );
} );

test( 'no sizes: no stored counts hides the ring, which stays loading, and says nothing', async () => {
	const wrapper = await mountSiteHealth( infoData( { storedProgress: { counts: { good: 0, recommended: 0, critical: 0 }, progress: null, label: 'loading', hasResults: false } }, { sections: [ WP_CORE ], sizes: false } ) );
	expect( [ ring( wrapper ).classes( 'loading' ), wrapper.find( '.site-health-progress' ).classes( 'hidden' ), wrapper.record.spoken ] ).toEqual( [ true, true, [] ] );
} );

test( 'sizes: the page left before the answer fills nothing and speaks nothing more', async () => {
	fakeTimers();
	let release;
	answerSizes = () => new Promise( ( resolve ) => {
		release = () => resolve( DIRECTORY_SIZES );
	} );
	const wrapper = await mountSiteHealth( infoData() );
	const { record } = wrapper;
	wrapper.unmount();
	await jest.advanceTimersByTimeAsync( 4000 );
	release();
	await jest.advanceTimersByTimeAsync( 10000 );
	expect( record.spoken ).toEqual( [ GOOD_TEXT ] );
	expect( PATHS_SIZES.fields[ 1 ].value ).toBe( 'Loading…' );
} );
