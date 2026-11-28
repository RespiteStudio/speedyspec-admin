/** @jest-environment jsdom */
// The page chrome the Taxonomies, Link Manager, and Users and Profile pages share
// (list-table-parts/page-chrome.js): one failure text (WordPress's message, that WordPress cannot
// be reached, or the generic one), the errors of a refused form write, one follow (the page read
// again when the answer leads to the address shown), the page actions (the failure notice that
// takes the focus), the die-error block, the title and body classes while a page is shown, and a
// write route's admin context (contextRoute()).
import { afterEach, expect, jest, test } from '@jest/globals';
import { defineComponent, h, nextTick, ref } from 'vue';
import { mountPart } from '../../helpers/mount.mjs';
import { DieError, contextRoute, failureText, followAnswer, formErrorsOf, isUnreachable, usePageActions, usePageChrome } from '../../../site/components/core/list-table-parts/page-chrome.js';
import { noticeElementId } from '../../../site/runtime/notices.js';

const BROKEN = 'An error occurred while processing your request. Please try again later.';
const UNREACHABLE = 'WordPress cannot be reached right now. Please try again in a moment.';

afterEach( () => {
	document.body.className = '';
	jest.restoreAllMocks();
} );

test( 'isUnreachable: both upstream codes and a status of 0, nothing else', () => {
	expect( isUnreachable( { code: 'admin_upstream_unreachable' } ) ).toBe( true );
	expect( isUnreachable( { code: 'admin_upstream_timeout' } ) ).toBe( true );
	expect( isUnreachable( { status: 0 } ) ).toBe( true );
	expect( isUnreachable( { status: 500, code: 'term_write_died' } ) ).toBe( false );
	expect( isUnreachable( null ) ).toBe( false );
} );

test( 'failureText: unreachable first, then WordPress\'s message, then the fallback', () => {
	expect( failureText( { code: 'admin_upstream_timeout', message: 'ignored' } ) ).toBe( UNREACHABLE );
	expect( failureText( { status: 500, message: 'A plugin refused.' } ) ).toBe( 'A plugin refused.' );
	expect( failureText( { status: 500, message: '' } ) ).toBe( BROKEN );
	expect( failureText( { status: 500 }, 'Error while saving the changes.' ) ).toBe( 'Error while saving the changes.' );
} );

test( 'followAnswer: the address shown is followed and read again; another is only followed; none does nothing', async () => {
	const calls = [];
	const router = { follow: async ( answer, options ) => calls.push( [ 'follow', answer, options ?? null ] ), refresh: async () => calls.push( [ 'refresh' ] ) };
	const where = { origin: 'http://localhost', pathname: '/wp-admin/term.php', search: '?taxonomy=category&tag_ID=5&message=3' };
	await followAnswer( { router, where }, { redirect: 'term.php?taxonomy=category&tag_ID=5&message=3' }, { replace: true } );
	expect( calls ).toEqual( [ [ 'follow', { redirect: 'term.php?taxonomy=category&tag_ID=5&message=3' }, { replace: true } ], [ 'refresh' ] ] );
	calls.length = 0;
	await followAnswer( { router, where }, { redirect: 'edit-tags.php?taxonomy=category' } );
	expect( calls ).toEqual( [ [ 'follow', { redirect: 'edit-tags.php?taxonomy=category' }, null ] ] );
	calls.length = 0;
	await followAnswer( { router, where }, { redirect: null, location: null } );
	expect( calls ).toEqual( [] );
} );

test( 'DieError: the heading when given, and the message, as text', () => {
	const wrapper = mountPart( DieError, { props: { error: { heading: '<b>No</b>', message: 'Invalid taxonomy.' }, classes: 'wp-admin-x-error' } } );
	expect( wrapper.classes() ).toContain( 'wp-admin-x-error' );
	expect( wrapper.find( 'h2' ).text() ).toBe( '<b>No</b>' );
	expect( wrapper.find( 'p' ).text() ).toBe( 'Invalid taxonomy.' );
	expect( mountPart( DieError, { props: { error: { message: 'x' }, classes: 'c' } } ).find( 'h2' ).exists() ).toBe( false );
} );

test( 'usePageChrome: title and body classes while shown, again on new data; classes removed on unmount; invalid class tokens dropped', async () => {
	const titles = [];
	const shown = [];
	const data = ref( { title: 'Edit Category', bodyClasses: [ 'term-php', 'bad token', 'taxonomy-category' ] } );
	const Page = defineComponent( {
		props: [ 'data' ],
		setup( props ) {
			const chrome = usePageChrome( props, { onShown: ( value ) => shown.push( value.title ) } );
			return () => h( 'p', chrome.blocked.value ? 'blocked' : 'open' );
		},
	} );
	const wrapper = mountPart( { setup: () => () => h( Page, { data: data.value } ) }, { provide: { frameChannel: { setTitle: ( title ) => titles.push( title ) } } } );
	await nextTick();
	expect( titles ).toEqual( [ 'Edit Category' ] );
	expect( [ ...document.body.classList ] ).toEqual( [ 'term-php', 'taxonomy-category' ] );
	expect( wrapper.text() ).toBe( 'open' );
	data.value = { title: '', bodyClasses: [ 'edit-tags-php' ], error: { message: 'No.' } };
	await nextTick();
	await nextTick();
	expect( titles ).toEqual( [ 'Edit Category', null ] );
	expect( [ ...document.body.classList ] ).toEqual( [ 'edit-tags-php' ] );
	expect( wrapper.text() ).toBe( 'blocked' );
	expect( shown ).toEqual( [ 'Edit Category', '' ] );
	wrapper.unmount();
	expect( [ ...document.body.classList ] ).toEqual( [] );
} );

test( 'body classes keep one-token entries only: a name with a space, a tab, an empty string or a non-string is dropped', async () => {
	const data = ref( { bodyClasses: [ 'wp-detached', 'two words', 'tab\tname', '', 5, null, 'edit-tags-php', 'a.b', 'under_score-1' ] } );
	const Page = defineComponent( {
		props: [ 'data' ],
		setup( props ) {
			usePageChrome( props );
			return () => h( 'p' );
		},
	} );
	mountPart( { setup: () => () => h( Page, { data: data.value } ) } );
	await nextTick();
	expect( [ ...document.body.classList ] ).toEqual( [ 'wp-detached', 'edit-tags-php', 'under_score-1' ] );
} );

test( 'formErrorsOf: the errors of a refused form write that have a message, else none', () => {
	expect( formErrorsOf( { data: { errors: [ { code: 'a', message: 'First.' }, { code: 'b', message: '' }, { code: 'c' }, null ] } } ) ).toEqual( [ { code: 'a', message: 'First.' } ] );
	expect( formErrorsOf( { data: {} } ) ).toEqual( [] );
	expect( formErrorsOf( null ) ).toEqual( [] );
} );

/** Mounts a component that only calls usePageActions() with `options`, and gives its actions. */
function mountActions( provide, options = { pathname: '/wp-admin/users.php' } ) {
	let actions = null;
	mountPart( defineComponent( {
		setup() {
			actions = usePageActions( options );
			return () => h( 'div' );
		},
	} ), { provide } );
	return actions;
}

test( 'usePageActions: a failure is logged, said in a page notice that takes the focus, and spoken; focus: false keeps it where it is', async () => {
	const added = [];
	const spoken = [];
	const notices = {
		add: ( notice ) => {
			added.push( notice );
			const id = 'notice-' + added.length;
			const element = document.createElement( 'div' );
			element.id = noticeElementId( id );
			element.tabIndex = -1;
			document.body.appendChild( element );
			return id;
		},
	};
	const warn = jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
	const actions = mountActions( { notices, speak: ( message ) => spoken.push( message ), pageLocation: { origin: 'http://localhost', pathname: '/wp-admin/users.php', search: '' } } );

	await actions.failed( { status: 500, message: 'A plugin refused.' }, 'Could not run it:' );
	expect( warn ).toHaveBeenCalledWith( 'Could not run it:', { status: 500, message: 'A plugin refused.' } );
	expect( added ).toEqual( [ { type: 'error', message: 'A plugin refused.', dismissible: true, scope: 'page' } ] );
	expect( spoken ).toEqual( [ 'A plugin refused.' ] );
	expect( document.activeElement?.id ).toBe( noticeElementId( 'notice-1' ) );

	await actions.say( 'Invalid URL format.', { focus: false } );
	expect( spoken ).toEqual( [ 'A plugin refused.', 'Invalid URL format.' ] );
	expect( document.activeElement?.id ).toBe( noticeElementId( 'notice-1' ) );

	await actions.failed( { code: 'admin_upstream_timeout' }, 'Could not run it:' );
	expect( added[ 2 ].message ).toBe( UNREACHABLE );
	expect( document.activeElement?.id ).toBe( noticeElementId( 'notice-3' ) );
	document.body.innerHTML = '';
} );

test( 'usePageActions: where() is the location given, else the pathname; follow() follows from it', async () => {
	const calls = [];
	const router = { follow: async ( answer ) => calls.push( answer ), refresh: async () => calls.push( 'refresh' ) };
	const given = { origin: 'http://localhost', pathname: '/wp-admin/user-new.php', search: '' };
	const actions = mountActions( { router, pageLocation: given } );
	expect( actions.where() ).toBe( given );
	await actions.follow( { redirect: 'users.php?update=add' } );
	expect( calls ).toEqual( [ { redirect: 'users.php?update=add' } ] );
	const failureOnly = mountActions( {}, { pathname: '/wp-admin/profile.php', failureText: () => 'Strategy text.' } );
	expect( failureOnly.where().pathname ).toBe( globalThis.location.pathname );
} );

test( 'contextRoute: the site context leaves the route as it is', () => {
	expect( contextRoute( 'wp-admin/v1/users/bulk', 'site' ) ).toBe( 'wp-admin/v1/users/bulk' );
} );

test( 'contextRoute: the network context is appended to the route\'s query', () => {
	expect( contextRoute( 'wp-admin/v1/network/sites/2/users/bulk', 'network' ) ).toBe( 'wp-admin/v1/network/sites/2/users/bulk?context=network' );
} );

test( 'contextRoute: a query the route has is kept, the context after it', () => {
	expect( contextRoute( 'wp-admin/v1/network/sites?screen=x', 'network' ) ).toBe( 'wp-admin/v1/network/sites?screen=x&context=network' );
} );

test( 'contextRoute: the user context is appended too', () => {
	expect( contextRoute( 'wp-admin/v1/users/me/color-scheme', 'user' ) ).toBe( 'wp-admin/v1/users/me/color-scheme?context=user' );
} );
