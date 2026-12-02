/** @jest-environment jsdom */
// Compare Revisions' writes and failures: Restore posts the revision's request
// (`POST revisions/<id>/restore`) and follows the answer (the editor with message=5, or classic's
// edit.php); a failed restore says why in a page notice; a failed diff shows classic's
// load-failure text (revisions.js's `diff-error`).
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { DIFFS, answerDiffs, apiError, compared, deferred, loadContracts, mountRevisions, restoreRoute, revisionsData, settle } from './data.mjs';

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

const restoreButton = ( wrapper ) => wrapper.find( '.diff-meta-to input.restore-revision' );
const previous = ( wrapper ) => wrapper.find( '.revisions-previous input' );
const EDITOR = { redirect: 'post.php?post=5&action=edit&message=5&revision=13', location: null };

/** The page at revision 13 (Previous from the current one), with its diffs answered. */
async function atThirteen( respond ) {
	api.respondWith( respond );
	const wrapper = await mountRevisions();
	await previous( wrapper ).trigger( 'click' );
	await settle();
	return wrapper;
}

test( 'Restore This Revision posts the revision\'s restore request and follows the answer to the editor', async () => {
	const wrapper = await atThirteen( async ( method, route, payload ) => ( route === DIFFS ? answerDiffs( method, route, payload ) : EDITOR ) );
	expect( restoreButton( wrapper ).attributes( 'value' ) ).toBe( 'Restore This Revision' );
	await restoreButton( wrapper ).trigger( 'click' );
	await settle();
	expect( api.calls.filter( ( call ) => call.method === 'POST' ) ).toEqual( [ { method: 'POST', route: restoreRoute( 13 ), payload: {} } ] );
	expect( wrapper.record.followed ).toEqual( [ EDITOR ] );
} );

test( 'a classic silent refusal (edit.php) is followed as it is', async () => {
	const wrapper = await atThirteen( async ( method, route, payload ) => ( route === DIFFS ? answerDiffs( method, route, payload ) : { redirect: 'edit.php' } ) );
	await restoreButton( wrapper ).trigger( 'click' );
	await settle();
	expect( wrapper.record.followed ).toEqual( [ { redirect: 'edit.php' } ] );
} );

test( 'a second press while the restore runs posts nothing more; the button is disabled meanwhile', async () => {
	const pending = deferred();
	const wrapper = await atThirteen( async ( method, route, payload ) => ( route === DIFFS ? answerDiffs( method, route, payload ) : pending.promise ) );
	await restoreButton( wrapper ).trigger( 'click' );
	await settle();
	expect( restoreButton( wrapper ).element.disabled ).toBe( true );
	await restoreButton( wrapper ).trigger( 'click' );
	await settle();
	expect( api.calls.filter( ( call ) => call.method === 'POST' ) ).toHaveLength( 1 );
	pending.resolve( EDITOR );
	await settle();
	expect( wrapper.record.followed ).toEqual( [ EDITOR ] );
} );

test( 'a locked post: the restore button is disabled and posts nothing', async () => {
	api.respondWith( answerDiffs );
	const wrapper = await mountRevisions( revisionsData( { locked: true } ) );
	await previous( wrapper ).trigger( 'click' );
	await settle();
	expect( restoreButton( wrapper ).element.disabled ).toBe( true );
	await restoreButton( wrapper ).trigger( 'click' );
	await settle();
	expect( api.calls.filter( ( call ) => call.method === 'POST' ) ).toEqual( [] );
} );

test( 'failure: a failed restore says why in a page notice, follows nothing, and the button works again', async () => {
	const wrapper = await atThirteen( async ( method, route, payload ) => {
		if ( route === DIFFS ) {
			return answerDiffs( method, route, payload );
		}
		throw apiError( 'Fixture failure.' );
	} );
	await restoreButton( wrapper ).trigger( 'click' );
	await settle();
	expect( wrapper.record.notices.map( ( notice ) => [ notice.type, notice.message ] ) ).toEqual( [ [ 'error', 'Fixture failure.' ] ] );
	expect( wrapper.record.spoken ).toEqual( [ 'Fixture failure.' ] );
	expect( wrapper.record.followed ).toEqual( [] );
	expect( restoreButton( wrapper ).element.disabled ).toBe( false );
} );

test( 'failure: a failed diffs answer shows the load-failure text in place of the diff; the next answer clears it', async () => {
	let fail = true;
	api.respondWith( async ( method, route, payload ) => {
		if ( compared( { payload } ).length > 1 ) {
			// The preload.
			return [];
		}
		if ( fail ) {
			throw apiError( 'Sorry, something went wrong. The requested comparison could not be loaded.', 400, 'revision_diffs_invalid' );
		}
		return answerDiffs( method, route, payload );
	} );
	const wrapper = await mountRevisions();
	await previous( wrapper ).trigger( 'click' );
	await settle();
	expect( wrapper.find( '.revisions' ).classes() ).toContain( 'diff-error' );
	expect( wrapper.find( '.revisions-diff .diff-error' ).text() ).toBe( 'An error occurred while loading the comparison. Please refresh the page and try again.' );
	expect( wrapper.find( '.revisions-diff h3' ).exists() ).toBe( false );
	fail = false;
	await previous( wrapper ).trigger( 'click' );
	await settle();
	expect( wrapper.find( '.revisions' ).classes() ).not.toContain( 'diff-error' );
	expect( wrapper.find( '.revisions-diff .diff-error' ).exists() ).toBe( false );
	expect( wrapper.find( '.revisions-diff td.diff-addedline' ).text() ).toContain( 'Content 12' );
} );

test( 'failure: an answer without the pair asked for is a failure too, as receiveDiff()', async () => {
	api.respondWith( async () => [] );
	const wrapper = await mountRevisions();
	await previous( wrapper ).trigger( 'click' );
	await settle();
	expect( wrapper.find( '.revisions-diff .diff-error' ).exists() ).toBe( true );
} );
