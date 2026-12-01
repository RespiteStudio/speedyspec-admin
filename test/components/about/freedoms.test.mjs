/** @jest-environment jsdom */
// core/about with the Freedoms tab (wp-admin/freedoms.php): the license sentence, the four
// freedoms with their images, the trademark and the plugins and themes sentences.
import { afterEach, beforeEach, expect, test } from '@jest/globals';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { aboutData, loadContracts, mountAbout } from './data.mjs';

const bodyClass = document.body.className;

beforeEach( async () => {
	window.history.pushState( {}, '', '/wp-admin/freedoms.php' );
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
} );
afterEach( () => {
	resetContracts();
	document.body.innerHTML = '';
	document.body.className = bodyClass;
	window.history.pushState( {}, '', '/' );
} );

const freedoms = ( links ) => aboutData( 'freedoms', 'site', links ? { links } : {} );

test( 'the license sentence in the feature section, with its link', async () => {
	const wrapper = await mountAbout( freedoms() );
	const section = wrapper.find( '.about__section.is-feature' );
	const p = section.find( 'p.about-description' );
	expect( p.text() ).toBe( 'WordPress comes with some awesome, worldview-changing rights courtesy of its license, the GPL.' );
	expect( p.find( 'a' ).text() ).toBe( 'license' );
	expect( p.find( 'a' ).attributes( 'href' ) ).toBe( 'https://wordpress.org/about/license/' );
} );

test( 'the four freedoms, each with its image, heading and text', async () => {
	const wrapper = await mountAbout( freedoms() );
	const columns = wrapper.findAll( '.about__section.has-2-columns .column.aligncenter' );
	expect( columns ).toHaveLength( 4 );
	expect( columns.map( ( column ) => column.find( 'img.freedom-image' ).attributes( 'src' ) ) ).toEqual( [ 1, 2, 3, 4 ].map( ( n ) => '/wp-admin/images/freedom-' + n + '.svg?ver=6.5' ) );
	expect( columns.every( ( column ) => column.find( 'img' ).attributes( 'alt' ) === '' ) ).toBe( true );
	expect( columns.map( ( column ) => column.find( 'h2.is-smaller-heading' ).text() ) ).toEqual( [ 'The 1st Freedom', 'The 2nd Freedom', 'The 3rd Freedom', 'The 4th Freedom' ] );
	expect( columns.map( ( column ) => column.find( 'p' ).text() ) ).toEqual( [
		'To run the program for any purpose.',
		'To study how the program works and change it to make it do what you wish.',
		'To redistribute.',
		'To distribute copies of your modified versions to others.',
	] );
} );

test( 'the trademark sentence with its link', async () => {
	const wrapper = await mountAbout( freedoms() );
	const [ trademark ] = wrapper.findAll( '.about__section.has-1-column .column p' );
	expect( trademark.text() ).toBe( 'WordPress grows when people like you tell their friends about it, and the thousands of businesses and services that are built on and around WordPress share that fact with their users. The WordPress community is flattered every time someone spreads the good word, just make sure to check out the WordPress Foundation trademark guidelines first.' );
	expect( trademark.find( 'a' ).text() ).toBe( 'check out the WordPress Foundation trademark guidelines' );
	expect( trademark.find( 'a' ).attributes( 'href' ) ).toBe( 'https://wordpressfoundation.org/trademark-policy/' );
} );

test( 'plugins and themes as paths are the admin\'s pages; the license link is the third', async () => {
	const wrapper = await mountAbout( freedoms( { plugins: { path: 'plugins.php' }, themes: { path: 'themes.php' } } ) );
	const p = wrapper.findAll( '.about__section.has-1-column .column p' )[ 1 ];
	expect( p.text() ).toBe( 'Every plugin and theme in WordPress.org’s directory is 100% GPL or a similarly free and compatible license, so you can feel safe finding plugins and themes there. If you get a plugin or theme from another source, make sure to ask them if it’s GPL first. If they do not respect the WordPress license, it is not recommended to use them.' );
	expect( p.findAll( 'a' ).map( ( a ) => [ a.text(), a.attributes( 'href' ) ] ) ).toEqual( [
		[ 'plugins', '/wp-admin/plugins.php' ],
		[ 'themes', '/wp-admin/themes.php' ],
		[ 'ask them if it’s GPL', 'https://wordpress.org/about/license/' ],
	] );
} );

test( 'plugins and themes as URLs are those URLs', async () => {
	const wrapper = await mountAbout( freedoms( { plugins: { url: 'https://wordpress.org/plugins/' }, themes: { url: 'https://wordpress.org/themes/' } } ) );
	const links = wrapper.findAll( '.about__section.has-1-column .column p' )[ 1 ].findAll( 'a' );
	expect( links.slice( 0, 2 ).map( ( a ) => a.attributes( 'href' ) ) ).toEqual( [ 'https://wordpress.org/plugins/', 'https://wordpress.org/themes/' ] );
} );

test( 'a javascript: URL gives a link without href, a path with a scheme of that kind too', async () => {
	const wrapper = await mountAbout( freedoms( { plugins: { url: 'javascript:window.__ran=1' }, themes: { path: 'javascript:window.__ran=1' } } ) );
	const links = wrapper.findAll( '.about__section.has-1-column .column p' )[ 1 ].findAll( 'a' );
	expect( links[ 0 ].attributes( 'href' ) ).toBeUndefined();
	expect( links[ 1 ].attributes( 'href' ) ).toBeUndefined();
	expect( links[ 2 ].attributes( 'href' ) ).toBe( 'https://wordpress.org/about/license/' );
} );
