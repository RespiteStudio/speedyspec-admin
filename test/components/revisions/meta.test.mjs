/** @jest-environment jsdom */
// Compare Revisions from its data: the classic `.wrap` heading with the post's link and Go to
// editor, the From and To meta (revisions.js's Meta views, the `revisions-meta` template), and the
// diff (the `revisions-diff` template): each field's name and diff, core markup through InertHtml
// with ruling R7's classes, a filtered field through LegacyHtml.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { mountPart } from '../../helpers/mount.mjs';
import RevisionsMeta from '../../../site/components/core/revisions/meta.js';
import { answerDiffs, diff, labels, loadContracts, mountRevisions, revision, revisionsData, sameTitleDiff, settings, settle } from './data.mjs';

const stopNavigation = ( event ) => event.preventDefault();

beforeEach( async () => {
	document.addEventListener( 'click', stopNavigation );
	document.body.className = '';
	api.reset();
	api.respondWith( answerDiffs );
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
	delete globalThis.__revisionDiffRan;
} );
afterEach( () => {
	document.removeEventListener( 'click', stopNavigation );
	jest.restoreAllMocks();
	resetContracts();
} );

const flat = ( found ) => found.text().replace( /\s+/g, ' ' ).trim();
const mountMeta = ( props ) => mountPart( RevisionsMeta, { props: { type: 'to', revision: revision( 13 ), labels: labels(), locked: false, busy: false, ...props } } );

test( 'heading: the page host draws the h1 (heading.title); the .wrap has Go to editor, then the revisions frame', async () => {
	const wrapper = await mountRevisions();
	expect( wrapper.find( 'h1' ).exists() ).toBe( false );
	const back = wrapper.find( '.wrap > a' );
	expect( [ back.text(), back.attributes( 'href' ) ] ).toEqual( [ '← Go to editor', '/wp-admin/post.php?post=5&action=edit' ] );
	// The diff frame is inside the .wrap, after the link, as revisions.js appends it.
	expect( wrapper.find( '.wrap > .revisions' ).exists() ).toBe( true );
} );

test( 'page from data: the body has revision-php while it is shown, and the frame the title', async () => {
	const wrapper = await mountRevisions();
	expect( [ document.body.classList.contains( 'revision-php' ), wrapper.record.titles ] ).toEqual( [ true, [ 'Revisions' ] ] );
	wrapper.unmount();
	expect( document.body.classList.contains( 'revision-php' ) ).toBe( false );
} );

test( 'page from data: a failed page says so', async () => {
	const wrapper = await mountRevisions( { failed: true } );
	expect( wrapper.find( '.wp-admin-revisions-failed' ).text() ).toBe( 'The Compare Revisions page could not be loaded.' );
	expect( wrapper.find( '.revisions' ).exists() ).toBe( false );
} );

test( 'Go to editor: an editor address out of http(s) gives no link', async () => {
	const wrapper = await mountRevisions( revisionsData( { heading: { title: 'Compare Revisions of “Hello”', editPath: 'javascript:alert(1)' } } ) );
	expect( wrapper.find( '.wrap > a' ).exists() ).toBe( false );
} );

test( 'meta: To has the avatar (1x and 2x), "Revision by <name>", the time ago and the date', async () => {
	const wrapper = await mountRevisions();
	const to = wrapper.find( '.revisions-meta .diff-meta.diff-meta-to' );
	expect( to.find( 'strong#diff-title-to' ).text() ).toBe( 'To:' );
	const avatar = to.find( '.author-card img.avatar' );
	expect( [ avatar.attributes( 'src' ), avatar.attributes( 'srcset' ), avatar.classes(), avatar.attributes( 'width' ) ] ).toEqual( [ 'http://localhost/avatar/7?s=32', 'http://localhost/avatar/7?s=64 2x', [ 'avatar', 'avatar-32', 'photo' ], '32' ] );
	expect( flat( to.find( '.byline' ) ) ).toBe( 'Current Revision by Ada Admin' );
	expect( to.find( '.byline .author-name' ).text() ).toBe( 'Ada Admin' );
	expect( to.find( '.time-ago' ).text() ).toBe( '14 mins ago' );
	expect( to.find( '.date' ).text() ).toBe( '(' + revision( 14 ).dateShort + ')' );
	const from = wrapper.find( '.revisions-meta .diff-meta.diff-meta-from' );
	expect( from.find( 'strong#diff-title-from' ).text() ).toBe( 'From:' );
	expect( flat( from.find( '.byline' ) ) ).toBe( 'Revision by Ada Admin' );
} );

test( 'meta: no avatar without its URL; an autosave says "Autosave by" and its card is marked autosave', () => {
	const wrapper = mountMeta( { revision: revision( 13, { autosave: true, author: { id: 7, name: 'Ada <b>', avatar: null, avatar2x: null } } ) } );
	expect( wrapper.find( 'img' ).exists() ).toBe( false );
	expect( wrapper.find( '.author-card' ).classes() ).toContain( 'autosave' );
	expect( flat( wrapper.find( '.byline' ) ) ).toBe( 'Autosave by Ada <b>' );
	expect( wrapper.find( '.byline b' ).exists() ).toBe( false );
} );

test( 'meta: From without a revision (the first) says "No previous revision."', () => {
	const wrapper = mountMeta( { type: 'from', revision: null } );
	expect( wrapper.find( 'strong#diff-title-from' ).text() ).toBe( 'From:' );
	expect( wrapper.find( '.no-previous' ).text() ).toBe( 'No previous revision.' );
	expect( wrapper.find( '.author-card' ).exists() ).toBe( false );
} );

test( 'restore: Restore This Revision on To, Restore This Autosave for an autosave; none on From or without restore', () => {
	const button = ( wrapper ) => wrapper.find( 'input.restore-revision' );
	const shown = mountMeta();
	expect( [ button( shown ).attributes( 'type' ), button( shown ).classes(), button( shown ).attributes( 'value' ), button( shown ).element.disabled ] ).toEqual( [ 'button', [ 'restore-revision', 'button', 'button-primary', 'button-compact' ], 'Restore This Revision', false ] );
	expect( button( mountMeta( { revision: revision( 13, { autosave: true } ) } ) ).attributes( 'value' ) ).toBe( 'Restore This Autosave' );
	expect( button( mountMeta( { type: 'from' } ) ).exists() ).toBe( false );
	expect( button( mountMeta( { revision: revision( 13, { restore: null } ) } ) ).exists() ).toBe( false );
} );

test( 'restore: disabled for the current revision, as classic\'s template, and posts nothing', async () => {
	const current = mountMeta( { revision: revision( 14, { current: true } ) } );
	const button = current.find( 'input.restore-revision' );
	expect( [ button.attributes( 'value' ), button.classes(), button.element.disabled ] ).toEqual( [ 'Restore This Revision', [ 'restore-revision', 'button', 'button-primary', 'button-compact' ], true ] );
	const page = await mountRevisions();
	expect( page.find( '.diff-meta-to input.restore-revision' ).element.disabled ).toBe( true );
	await page.find( '.diff-meta-to input.restore-revision' ).trigger( 'click' );
	await settle();
	expect( api.calls.filter( ( call ) => call.method === 'POST' ) ).toEqual( [] );
} );

test( 'restore: disabled while the post is locked (wp_check_post_lock()) or a restore runs', () => {
	expect( mountMeta( { locked: true } ).find( 'input.restore-revision' ).element.disabled ).toBe( true );
	expect( mountMeta( { busy: true } ).find( 'input.restore-revision' ).element.disabled ).toBe( true );
} );

test( 'diff: each field\'s name as an h3, then its diff with the classes of core\'s diff tables kept and no others', async () => {
	const wrapper = await mountRevisions();
	const frame = wrapper.find( '.revisions-diff-frame .revisions-diff .diff' );
	expect( frame.findAll( 'h3' ).map( ( h3 ) => h3.text() ) ).toEqual( [ 'Title', 'Content' ] );
	const table = frame.findAll( '.wp-admin-inert-html table' )[ 1 ];
	expect( table.classes() ).toEqual( [ 'diff', 'is-split-view' ] );
	expect( table.find( 'tr' ).classes() ).toEqual( [ 'diff-sub-title' ] );
	expect( table.find( 'td.diff-deletedline' ).text() ).toContain( 'Content 13' );
	expect( table.find( 'td.diff-addedline' ).text() ).toContain( 'Content 14' );
	// The title table's cols keep the classes revisions.css sizes them by (col.diffsplit.middle).
	expect( frame.findAll( '.wp-admin-inert-html col' ).map( ( col ) => col.classes() ) ).toEqual( [ [ 'content', 'diffsplit', 'left' ], [ 'content', 'diffsplit', 'middle' ], [ 'content', 'diffsplit', 'right' ] ] );
	// The screen-reader prefixes stay hidden text, the icons keep their classes.
	const deleted = table.find( 'td.diff-deletedline .screen-reader-text' );
	expect( [ deleted.element.textContent, deleted.classes() ] ).toEqual( [ 'Deleted: ', [ 'screen-reader-text' ] ] );
	expect( table.find( 'td.diff-addedline .screen-reader-text' ).element.textContent ).toBe( 'Added: ' );
	expect( table.find( 'td.diff-deletedline span.dashicons' ).classes() ).toEqual( [ 'dashicons', 'dashicons-minus' ] );
	expect( table.find( 'td.diff-addedline span.dashicons' ).classes() ).toEqual( [ 'dashicons', 'dashicons-plus' ] );
	expect( wrapper.find( '.revisions-identical' ).exists() ).toBe( false );
} );

test( 'inert: a diff with <img onerror> or a script runs nothing', async () => {
	const evil = { id: '13:14', fields: [ { id: 'post_title', name: 'Title', diff: '<table class="diff"><tbody><tr><td class="diff-addedline"><img src="x" onerror="window.__revisionDiffRan = 1">&lt;img&gt;</td></tr></tbody></table><script>window.__revisionDiffRan = 2</script>', legacy: false } ] };
	const wrapper = await mountRevisions( revisionsData( { settings: settings( { diffData: [ evil ] } ) } ) );
	await settle();
	const cell = wrapper.find( '.revisions-diff td.diff-addedline' );
	expect( cell.text() ).toBe( '<img>' );
	expect( cell.find( 'img' ).exists() ? cell.find( 'img' ).attributes( 'onerror' ) : undefined ).toBeUndefined();
	expect( wrapper.find( '.revisions-diff script' ).exists() ).toBe( false );
	expect( globalThis.__revisionDiffRan ).toBeUndefined();
} );

test( 'legacy: a field flagged legacy (wp_get_revision_ui_diff filtered) goes through LegacyHtml, its script runs', async () => {
	const legacy = { id: '13:14', fields: [ { id: 'detached_fixture', name: 'Fixture field', diff: '<table class="diff plugin"><tbody><tr><td>Fixture</td></tr></tbody></table><script>globalThis.__revisionDiffRan = 1</script>', legacy: true } ] };
	const wrapper = await mountRevisions( revisionsData( { settings: settings( { diffData: [ legacy ] } ) } ) );
	await settle();
	const island = wrapper.find( '.revisions-diff .wp-admin-legacy-html' );
	expect( island.find( 'table.diff.plugin td' ).text() ).toBe( 'Fixture' );
	expect( wrapper.find( '.revisions-diff h3' ).text() ).toBe( 'Fixture field' );
	expect( globalThis.__revisionDiffRan ).toBe( 1 );
} );

test( 'identical: when no field differs (only the unchanged title) it says "These revisions are identical."', async () => {
	const same = { id: '13:14', fields: [ { id: 'post_title', name: 'Title', diff: sameTitleDiff(), legacy: false } ] };
	const wrapper = await mountRevisions( revisionsData( { settings: settings( { diffData: [ same ] } ) } ) );
	expect( wrapper.find( '.revisions-diff .revisions-identical' ).text() ).toBe( 'These revisions are identical.' );
	expect( wrapper.find( '.revisions-diff h3' ).text() ).toBe( 'Title' );
} );

test( 'init: the diff the page came with is shown with no request for it', async () => {
	const wrapper = await mountRevisions( revisionsData( { settings: settings( { diffData: [ diff( '13:14' ) ] } ) } ) );
	expect( wrapper.find( '.revisions-diff td.diff-addedline' ).text() ).toContain( 'Content 14' );
	expect( api.calls.flatMap( ( call ) => call.payload ?? [] ).filter( ( [ , key ] ) => key === '13:14' ) ).toEqual( [] );
} );
