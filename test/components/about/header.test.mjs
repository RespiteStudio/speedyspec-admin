/** @jest-environment jsdom */
// The About header and tab strip (about/header.js) as classic about.php, credits.php,
// freedoms.php, privacy.php and contribute.php print them.
import { afterEach, beforeEach, expect, test } from '@jest/globals';
import { mountPart } from '../../helpers/mount.mjs';
import Header from '../../../site/components/core/about/header.js';
import { HOSTILE, aboutData } from './data.mjs';

const IDS = [ 'about', 'credits', 'freedoms', 'privacy', 'contribute' ];
const mountHeader = ( data ) => mountPart( Header, { props: { data } } );

const bodyClass = document.body.className;

beforeEach( () => window.history.pushState( {}, '', '/wp-admin/about.php' ) );
afterEach( () => {
	window.history.pushState( {}, '', '/' );
	document.body.className = bodyClass;
	document.body.innerHTML = '';
	delete window.__ran;
} );

test.each( IDS )( 'the h1 of %s is the data\'s heading title, and the only h1, with tabindex -1', ( tab ) => {
	const wrapper = mountHeader( aboutData( tab ) );
	const headings = wrapper.findAll( 'h1' );
	expect( headings ).toHaveLength( 1 );
	expect( headings[ 0 ].text() ).toBe( aboutData( tab ).heading.title );
	expect( headings[ 0 ].attributes( 'tabindex' ) ).toBe( '-1' );
	expect( wrapper.find( '.about__header > .about__header-title > h1' ).exists() ).toBe( true );
} );

test.each( [
	[ 'no title', { inPage: true } ],
	[ 'an empty title', { title: '', inPage: true } ],
] )( 'with %s the h1 is the page\'s title, as the page host\'s heading falls back', ( name, heading ) => {
	const wrapper = mountPart( Header, { props: { data: aboutData( 'credits', 'site', { heading } ), page: { path: 'credits.php', title: 'Credits' } } } );
	expect( wrapper.find( 'h1' ).text() ).toBe( 'Credits' );
} );

test( 'a heading with markup is text', () => {
	const wrapper = mountHeader( aboutData( 'about', 'site', { heading: { title: HOSTILE, inPage: true } } ) );
	expect( wrapper.find( 'h1' ).text() ).toBe( HOSTILE );
	expect( wrapper.find( 'img' ).exists() ).toBe( false );
	expect( window.__ran ).toBeUndefined();
} );

test.each( [
	[ 'about', null ],
	[ 'credits', 'Created by a worldwide team of passionate individuals' ],
	[ 'freedoms', 'WordPress is free and open source software' ],
	[ 'privacy', 'WordPress.org takes privacy and transparency very seriously' ],
	[ 'contribute', 'Be the future of WordPress' ],
] )( 'the header text of %s', ( tab, text ) => {
	const wrapper = mountHeader( aboutData( tab ) );
	const element = wrapper.find( '.about__header > .about__header-text' );
	expect( element.exists() ).toBe( text !== null );
	if ( text !== null ) {
		expect( element.text() ).toBe( text );
	}
} );

test.each( IDS )( 'the tab strip with %s current: five links, the current one nav-tab-active with aria-current', ( tab ) => {
	const wrapper = mountHeader( aboutData( tab ) );
	const nav = wrapper.find( 'nav.about__header-navigation.nav-tab-wrapper.wp-clearfix' );
	expect( nav.attributes( 'aria-label' ) ).toBe( 'Secondary menu' );
	const links = nav.findAll( 'a.nav-tab' );
	expect( links.map( ( link ) => link.text() ) ).toEqual( [ 'What’s New', 'Credits', 'Freedoms', 'Privacy', 'Get Involved' ] );
	expect( links.map( ( link ) => link.attributes( 'href' ) ) ).toEqual( [ 'about.php', 'credits.php', 'freedoms.php', 'privacy.php', 'contribute.php' ].map( ( file ) => '/wp-admin/' + file ) );
	links.forEach( ( link, index ) => {
		const current = IDS[ index ] === tab;
		expect( link.classes( 'nav-tab-active' ) ).toBe( current );
		expect( link.attributes( 'aria-current' ) ).toBe( current ? 'page' : undefined );
	} );
	expect( nav.findAll( '[aria-current]' ) ).toHaveLength( 1 );
} );

test( 'the network admin\'s links are under /wp-admin/network/', () => {
	window.history.pushState( {}, '', '/wp-admin/network/about.php' );
	const wrapper = mountHeader( aboutData( 'credits', 'network' ) );
	expect( wrapper.findAll( 'a.nav-tab' ).map( ( link ) => link.attributes( 'href' ) ) ).toEqual( [ 'about.php', 'credits.php', 'freedoms.php', 'privacy.php', 'contribute.php' ].map( ( file ) => '/wp-admin/network/' + file ) );
} );

test( 'the user admin\'s links are under /wp-admin/user/', () => {
	window.history.pushState( {}, '', '/wp-admin/user/about.php' );
	const wrapper = mountHeader( aboutData( 'privacy', 'user' ) );
	expect( wrapper.findAll( 'a.nav-tab' ).map( ( link ) => link.attributes( 'href' ) ) ).toEqual( [ 'about.php', 'credits.php', 'freedoms.php', 'privacy.php', 'contribute.php' ].map( ( file ) => '/wp-admin/user/' + file ) );
} );

test( 'on a site of a network the links are under that site\'s admin', () => {
	window.history.pushState( {}, '', '/sites/3/wp-admin/about.php' );
	const wrapper = mountHeader( aboutData( 'about' ) );
	expect( wrapper.findAll( 'a.nav-tab' ).map( ( link ) => link.attributes( 'href' ) ) ).toEqual( [ 'about.php', 'credits.php', 'freedoms.php', 'privacy.php', 'contribute.php' ].map( ( file ) => '/sites/3/wp-admin/' + file ) );
} );
