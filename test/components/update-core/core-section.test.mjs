/** @jest-environment jsdom */
// The core section of WordPress Updates (core_upgrade_preamble(), list_core_update(),
// dismissed_updates()): the heading, the backup notice, one list item per offer with its message,
// notes, buttons (classic's names, ids and classes) and hints, the footer line, and the hidden
// offers behind Show hidden updates; Hide this update and Bring back this update post their request
// and follow the answer.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { buttonClass } from '../../../site/components/core/update-core/core-section.js';
import {
	BACKUP_NOTICE, CURRENT, MAINTENANCE, apiError, buttonsOf, coreSection, developmentOffer, host, incompatibleOffer, loadContracts,
	localizedOffer, mountUpdateCore, offer, offerItems, reinstallOffer, settle, target, updateCoreData,
} from './data.mjs';

const stopNavigation = ( event ) => event.preventDefault();

beforeEach( async () => {
	document.addEventListener( 'click', stopNavigation );
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
} );
afterEach( () => {
	document.removeEventListener( 'click', stopNavigation );
	document.body.className = '';
	jest.restoreAllMocks();
	resetContracts();
} );

const mountSection = ( over, record = host() ) => mountUpdateCore( updateCoreData( { core: coreSection( over ) } ), record );

test( 'submit_button()\'s classes: the primary button is button-primary regular, the others button', () => {
	expect( buttonClass( { primary: true } ) ).toBe( 'button button-primary regular' );
	expect( buttonClass( { primary: false } ) ).toBe( 'button' );
} );

test( 'offers: upgrade shows the heading, the backup notice, the update and the re-install with classic\'s buttons, and the maintenance line', async () => {
	const wrapper = await mountSection();
	expect( wrapper.find( 'h2.response' ).text() ).toBe( 'An updated version of WordPress is available.' );
	const notice = wrapper.find( 'h2.response + div.notice.notice-warning.inline' );
	expect( notice.find( 'p' ).text() ).toBe( BACKUP_NOTICE.replace( /<[^>]+>/g, '' ) );
	expect( notice.findAll( 'a' ).map( ( a ) => a.attributes( 'href' ) ) ).toEqual( [ 'https://developer.wordpress.org/advanced-administration/security/backup/', 'https://wordpress.org/documentation/article/updating-wordpress/' ] );
	const items = offerItems( wrapper );
	expect( items ).toHaveLength( 2 );
	expect( items[ 0 ].find( ':scope > p' ).text() ).toBe( `You can update from WordPress ${ CURRENT } to WordPress 99.0 manually:` );
	expect( items[ 0 ].find( ':scope > p a' ).attributes( 'href' ) ).toBe( 'https://wordpress.org/documentation/wordpress-version/version-99-0/' );
	expect( buttonsOf( items[ 0 ] ) ).toEqual( [ [ 'upgrade', 'upgrade', 'button button-primary regular', 'Update to version 99.0', false ] ] );
	expect( items[ 1 ].find( ':scope > p' ).text() ).toBe( '' );
	expect( buttonsOf( items[ 1 ] ) ).toEqual( [ [ 'upgrade', 'upgrade', 'button', 'Re-install version ' + CURRENT, false ] ] );
	expect( items[ 0 ].find( 'form.upgrade' ).attributes( 'name' ) ).toBe( 'upgrade' );
	expect( wrapper.find( 'ul.core-updates + p' ).text() ).toBe( MAINTENANCE );
	expect( wrapper.find( '#show-dismissed' ).exists() ).toBe( false );
} );

test( 'offers: localized shows de_DE first with Update and Hide this update and its hint, then en_US', async () => {
	const wrapper = await mountSection( { offers: [ localizedOffer(), offer(), reinstallOffer() ] } );
	const [ de, en ] = offerItems( wrapper );
	expect( buttonsOf( de ) ).toEqual( [
		[ 'upgrade', 'upgrade', 'button button-primary regular', 'Update to version 99.0–en_US', false ],
		[ 'dismiss', 'dismiss', 'button', 'Hide this update', false ],
	] );
	expect( de.findAll( 'form.upgrade p.hint' ).map( ( hint ) => hint.text() ) ).toEqual( [ 'This localized version contains both the translation and various other localization fixes.' ] );
	expect( en.findAll( 'p.hint' ) ).toHaveLength( 0 );
} );

test( 'offers: incompatible shows the PHP message and its link as a second paragraph, and no button', async () => {
	const wrapper = await mountSection( { offers: [ incompatibleOffer(), reinstallOffer() ] } );
	const [ first ] = offerItems( wrapper );
	expect( first.findAll( ':scope > p' ).map( ( p ) => p.text() ) ).toEqual( [
		'You cannot update because WordPress 99.0 requires PHP version 99.0 or higher. You are running version 8.3.0.',
		'Learn more about updating PHP.',
	] );
	expect( buttonsOf( first ) ).toEqual( [] );
} );

test( 'offers: development shows the nightly message and button, and no backup notice', async () => {
	const wrapper = await mountSection( { heading: 'You are using a development version of WordPress.', notice: null, offers: [ developmentOffer() ] } );
	expect( wrapper.find( 'h2.response' ).text() ).toBe( 'You are using a development version of WordPress.' );
	expect( wrapper.find( '.notice-warning' ).exists() ).toBe( false );
	const [ item ] = offerItems( wrapper );
	expect( item.find( ':scope > p' ).text() ).toBe( 'You can update to the latest nightly build manually:' );
	expect( buttonsOf( item ) ).toEqual( [ [ 'upgrade', 'upgrade', 'button button-primary regular', 'Update to latest 7.2 nightly', false ] ] );
} );

test( 'latest: You have the latest version of WordPress. with the Re-install button and no maintenance line', async () => {
	const wrapper = await mountSection( { heading: 'You have the latest version of WordPress.', notice: null, offers: [ reinstallOffer() ], footer: null } );
	expect( wrapper.find( 'h2.response' ).text() ).toBe( 'You have the latest version of WordPress.' );
	expect( buttonsOf( offerItems( wrapper )[ 0 ] ) ).toEqual( [ [ 'upgrade', 'upgrade', 'button', 'Re-install version ' + CURRENT, false ] ] );
	expect( wrapper.find( 'ul.core-updates + p' ).exists() ).toBe( false );
} );

test( 'latest: without offers, the About link is the footer', async () => {
	const wrapper = await mountSection( { heading: 'You have the latest version of WordPress.', notice: null, offers: [], footer: '<a href="http://localhost:8911/wp-admin/about.php">Learn more about WordPress 7.2</a>.' } );
	expect( offerItems( wrapper ) ).toHaveLength( 0 );
	expect( wrapper.find( 'ul.core-updates + p' ).text() ).toBe( 'Learn more about WordPress 7.2.' );
} );

test( 'hide and bring back: Hide this update posts its dismissal and follows the answer to the page', async () => {
	const record = host();
	api.respondWith( async () => target() );
	const wrapper = await mountSection( { offers: [ localizedOffer(), offer() ] }, record );
	await offerItems( wrapper )[ 0 ].find( 'input[name="dismiss"]' ).trigger( 'click' );
	await settle();
	expect( api.calls ).toEqual( [ { method: 'POST', route: 'wp-admin/v1/updates/core/dismissal', payload: { version: '99.0', locale: 'de_DE', dismissed: true } } ] );
	expect( record.followed ).toEqual( [ target() ] );
	// The answer leads to the address shown: the router reads it again.
	expect( record.refreshed ).toBe( 1 );
} );

test( 'hide and bring back: Show hidden updates toggles the hidden list and its text; Bring back this update posts the undismissal', async () => {
	const record = host();
	api.respondWith( async () => target() );
	const wrapper = await mountSection( { offers: [ offer() ], hidden: [ localizedOffer( { hidden: true } ) ] }, record );
	const show = wrapper.find( 'p.hide-if-no-js button#show-dismissed' );
	const hidden = wrapper.find( 'ul#dismissed-updates.core-updates.dismissed' );
	expect( show.text() ).toBe( 'Show hidden updates' );
	expect( show.attributes( 'aria-expanded' ) ).toBe( 'false' );
	expect( hidden.element.style.display ).toBe( 'none' );
	expect( buttonsOf( hidden ) ).toEqual( [ [ 'undismiss', 'undismiss', 'button', 'Bring back this update', false ] ] );
	await show.trigger( 'click' );
	expect( show.text() ).toBe( 'Hide hidden updates' );
	expect( show.attributes( 'aria-expanded' ) ).toBe( 'true' );
	expect( hidden.element.style.display ).toBe( 'block' );
	await hidden.find( 'input[name="undismiss"]' ).trigger( 'click' );
	await settle();
	expect( api.calls ).toEqual( [ { method: 'POST', route: 'wp-admin/v1/updates/core/dismissal', payload: { version: '99.0', locale: 'de_DE', dismissed: false } } ] );
	expect( record.followed ).toEqual( [ target() ] );
	await show.trigger( 'click' );
	expect( show.text() ).toBe( 'Show hidden updates' );
	expect( hidden.element.style.display ).toBe( 'none' );
} );

test( 'hide and bring back: while the dismissal is on its way every button is disabled and a second click sends nothing', async () => {
	let release;
	api.respondWith( () => new Promise( ( resolve ) => {
		release = () => resolve( target() );
	} ) );
	const wrapper = await mountSection( { offers: [ localizedOffer(), offer() ] } );
	await offerItems( wrapper )[ 0 ].find( 'input[name="dismiss"]' ).trigger( 'click' );
	await settle();
	expect( wrapper.findAll( 'form.upgrade input[type="submit"]' ).map( ( input ) => input.element.disabled ) ).toEqual( [ true, true, true ] );
	await offerItems( wrapper )[ 1 ].find( 'input[name="upgrade"]' ).trigger( 'click' );
	await settle();
	expect( api.calls ).toHaveLength( 1 );
	release();
	await settle();
} );

test( 'a failed answer: a failed dismissal is said in a page notice, nothing is followed and the buttons work again', async () => {
	const record = host();
	api.respondWith( async () => {
		throw apiError( 'Fixture dismissal failure.', 400, 'fixture_failure' );
	} );
	const wrapper = await mountSection( { offers: [ localizedOffer(), offer() ] }, record );
	await offerItems( wrapper )[ 0 ].find( 'input[name="dismiss"]' ).trigger( 'click' );
	await settle();
	expect( record.notices ).toEqual( [ { type: 'error', message: 'Fixture dismissal failure.', dismissible: true, scope: 'page' } ] );
	expect( record.spoken ).toContain( 'Fixture dismissal failure.' );
	expect( record.followed ).toEqual( [] );
	expect( wrapper.findAll( 'form.upgrade input[type="submit"]' ).map( ( input ) => input.element.disabled ) ).toEqual( [ false, false, false ] );
} );

test( 'a failed follow: when the router cannot open where the answer leads, the buttons work again', async () => {
	const record = host();
	record.provide.router.follow = async () => {
		throw new Error( 'Fixture: the router failed.' );
	};
	api.respondWith( async () => target() );
	const wrapper = await mountSection( { offers: [ localizedOffer(), offer() ] }, record );
	await offerItems( wrapper )[ 0 ].find( 'input[name="dismiss"]' ).trigger( 'click' );
	await settle();
	expect( wrapper.findAll( 'form.upgrade input[type="submit"]' ).map( ( input ) => input.element.disabled ) ).toEqual( [ false, false, false ] );
} );

test( 'hidden offers: the hidden list item is the same markup as an offer\'s', async () => {
	const wrapper = await mountSection( { offers: [ localizedOffer() ], hidden: [ localizedOffer() ] } );
	const shown = offerItems( wrapper )[ 0 ].html();
	expect( wrapper.find( 'ul#dismissed-updates > li' ).html() ).toBe( shown );
} );
