// Compare Revisions' model (revisions/state.js), as revisions.js's FrameState, Buttons, Slider and
// Router keep it: the position (`to`, and `from` one before it or another in compare-two mode),
// the diff keys to load and to preload, and the address.
import { expect, test } from '@jest/globals';
import { address, diffKey, failed, fromAddress, init, isIdentical, prefetch, receive, requested, select, selectPair, toggleCompareTwo } from '../../../site/components/core/revisions/state.js';
import { diff, fields, revision, sameTitleDiff, settings } from './data.mjs';

const at = ( state ) => [ state.fromIndex, state.toIndex, state.compareTwo ];
const many = ( count ) => Array.from( { length: count }, ( _, i ) => revision( 100 + i ) );

test( 'init: the revisions, `to` and `from` by position, compare-two from compareTwoMode, the initial diff loaded', () => {
	const state = init( settings() );
	expect( state.ids ).toEqual( [ 11, 12, 13, 14 ] );
	expect( at( state ) ).toEqual( [ 2, 3, false ] );
	expect( diffKey( state ) ).toBe( '13:14' );
	expect( state.diffs[ '13:14' ] ).toEqual( diff( '13:14' ).fields );
	expect( state.pending ).toEqual( [] );
} );

test( 'init: the first revision has no `from` (0), compare-two mode keeps the given `from`', () => {
	expect( at( init( settings( { to: 11, from: 0, diffData: [ diff( '0:11' ) ] } ) ) ) ).toEqual( [ null, 0, false ] );
	expect( diffKey( init( settings( { to: 11, from: 0 } ) ) ) ).toBe( '0:11' );
	expect( at( init( settings( { to: 14, from: 11, compareTwoMode: 1 } ) ) ) ).toEqual( [ 0, 3, true ] );
} );

test( 'init: an unknown `to` falls back to the newest revision; bad settings give no revisions', () => {
	expect( at( init( settings( { to: 99, from: 0 } ) ) ) ).toEqual( [ 2, 3, false ] );
	const empty = init( null );
	expect( [ empty.ids, empty.toIndex ] ).toEqual( [ [], -1 ] );
	expect( diffKey( empty ) ).toBe( '' );
	expect( address( empty ) ).toBe( '' );
} );

test( 'select: Previous and Next as gotoModel(): `to` the position, `from` the one before, none at the first; clamped', () => {
	const state = init( settings() );
	expect( at( select( state, 1 ) ) ).toEqual( [ 0, 1, false ] );
	expect( at( select( state, 0 ) ) ).toEqual( [ null, 0, false ] );
	expect( at( select( state, -4 ) ) ).toEqual( [ null, 0, false ] );
	expect( at( select( state, 9 ) ) ).toEqual( [ 2, 3, false ] );
	expect( diffKey( select( state, 0 ) ) ).toBe( '0:11' );
	expect( diffKey( select( state, 2 ) ) ).toBe( '12:13' );
	// Pure: the state given is unchanged.
	expect( at( state ) ).toEqual( [ 2, 3, false ] );
} );

test( 'select: the address of one revision is revision.php?revision=<id>', () => {
	expect( address( select( init( settings() ), 1 ) ) ).toBe( 'revision.php?revision=12' );
	expect( address( select( init( settings() ), 0 ) ) ).toBe( 'revision.php?revision=11' );
} );

test( 'compare two: switching on at the first revision bumps `to` one over; elsewhere keeps the pair', () => {
	const first = toggleCompareTwo( select( init( settings() ), 0 ) );
	expect( at( first ) ).toEqual( [ 0, 1, true ] );
	expect( at( toggleCompareTwo( init( settings() ) ) ) ).toEqual( [ 2, 3, true ] );
} );

test( 'compare two: selectPair moves both handles; they cannot meet or cross; out of range is refused', () => {
	const two = toggleCompareTwo( init( settings() ) );
	const moved = selectPair( two, 0, 2 );
	expect( at( moved ) ).toEqual( [ 0, 2, true ] );
	expect( diffKey( moved ) ).toBe( '11:13' );
	expect( selectPair( two, 2, 2 ) ).toBe( two );
	expect( selectPair( two, 3, 1 ) ).toBe( two );
	expect( selectPair( two, -1, 2 ) ).toBe( two );
	expect( selectPair( two, 0, 4 ) ).toBe( two );
	// Not in compare-two mode: nothing.
	const one = init( settings() );
	expect( selectPair( one, 0, 2 ) ).toBe( one );
} );

test( 'compare two: the address is ?from=<a>&to=<b>; unchecking returns to one, `from` the one before `to`', () => {
	const moved = selectPair( toggleCompareTwo( init( settings() ) ), 0, 2 );
	expect( address( moved ) ).toBe( 'revision.php?from=11&to=13' );
	const single = toggleCompareTwo( moved );
	expect( at( single ) ).toEqual( [ 1, 2, false ] );
	expect( address( single ) ).toBe( 'revision.php?revision=13' );
	expect( at( toggleCompareTwo( toggleCompareTwo( select( init( settings() ), 0 ) ) ) ) ).toEqual( [ 0, 1, false ] );
} );

test( 'fromAddress: ?revision=<id> selects that revision; ?from=&to= compare-two; to alone one revision', () => {
	const given = settings();
	expect( at( fromAddress( given, '?revision=12' ) ) ).toEqual( [ 0, 1, false ] );
	expect( at( fromAddress( given, '/wp-admin/revision.php?revision=11' ) ) ).toEqual( [ null, 0, false ] );
	expect( at( fromAddress( given, new URLSearchParams( 'from=11&to=13' ) ) ) ).toEqual( [ 0, 2, true ] );
	expect( at( fromAddress( given, 'to=13' ) ) ).toEqual( [ 1, 2, false ] );
	// As revision.php: `from` must be a number other than 0.
	expect( at( fromAddress( given, 'from=0&to=13' ) ) ).toEqual( [ 1, 2, false ] );
	expect( at( fromAddress( given, 'from=x&to=13' ) ) ).toEqual( [ 1, 2, false ] );
} );

test( 'fromAddress: an id that is not one of the revisions, a crossed pair or no id gives null', () => {
	const given = settings();
	expect( fromAddress( given, '?revision=99' ) ).toBe( null );
	expect( fromAddress( given, '?from=99&to=13' ) ).toBe( null );
	expect( fromAddress( given, '?from=13&to=11' ) ).toBe( null );
	expect( fromAddress( given, '' ) ).toBe( null );
} );

test( 'receive: answered diffs are kept by id and leave the pending list; failed() drops them from it', () => {
	let state = requested( init( settings() ), [ '12:13', '11:12' ] );
	expect( state.pending ).toEqual( [ '12:13', '11:12' ] );
	state = receive( state, [ diff( '12:13' ), { id: 'bad' }, null ] );
	expect( Object.keys( state.diffs ).sort() ).toEqual( [ '12:13', '13:14' ] );
	expect( state.pending ).toEqual( [ '11:12' ] );
	expect( failed( state, [ '11:12' ] ).pending ).toEqual( [] );
} );

test( 'prefetch: the single-revision diffs not loaded or asked for, closest to `to` first, at most 40, as revisions.js loadAll()', () => {
	const state = init( settings() );
	expect( prefetch( state ) ).toEqual( [ '12:13', '11:12', '0:11' ] );
	expect( prefetch( requested( state, [ '11:12' ] ) ) ).toEqual( [ '12:13', '0:11' ] );
	expect( prefetch( select( state, 1 ) ) ).toEqual( [ '11:12', '0:11', '12:13' ] );
	const big = init( settings( { revisionData: many( 60 ), to: 130, from: 129, diffData: [] } ) );
	const keys = prefetch( big );
	expect( keys ).toHaveLength( 40 );
	expect( keys.slice( 0, 3 ) ).toEqual( [ '129:130', '128:129', '130:131' ] );
	// Compare-two mode preloads nothing (revisions.js: "@todo Compare-two loading strategy").
	expect( prefetch( toggleCompareTwo( state ) ) ).toEqual( [] );
} );

test( 'isIdentical: no field differs (only the unchanged title); a changed or legacy field differs', () => {
	expect( isIdentical( [ { id: 'post_title', name: 'Title', diff: sameTitleDiff(), legacy: false } ] ) ).toBe( true );
	expect( isIdentical( [] ) ).toBe( true );
	expect( isIdentical( fields( 1, 2 ) ) ).toBe( false );
	expect( isIdentical( [ { id: 'x', name: 'X', diff: '<p>plugin</p>', legacy: true } ] ) ).toBe( false );
	expect( isIdentical( null ) ).toBe( false );
} );
