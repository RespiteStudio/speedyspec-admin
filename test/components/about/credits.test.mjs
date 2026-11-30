/** @jest-environment jsdom */
// core/about, the Credits tab (wp-admin/credits.php): the fallback, the blocks of people and lists.
import { afterEach, beforeEach, expect, test } from '@jest/globals';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { HOSTILE, aboutData, fullCredits, loadContracts, mountAbout, peopleGroup, person } from './data.mjs';

const bodyClass = document.body.className;
const credits = ( value ) => aboutData( 'credits', 'site', { credits: value } );

beforeEach( async () => {
	window.history.pushState( {}, '', '/wp-admin/credits.php' );
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
} );
afterEach( () => {
	resetContracts();
	contracts.configure( { replacements: {}, slots: {} } );
	delete window.__ran;
	document.body.className = bodyClass;
	document.body.innerHTML = '';
	window.history.pushState( {}, '', '/' );
} );

test( 'no credits: the fallback paragraph and its two links', async () => {
	const wrapper = await mountAbout( credits( null ), { path: 'credits.php' } );
	const section = wrapper.find( '.about__section.has-1-column.has-gutters .column.aligncenter' );
	expect( section.find( 'p' ).text() ).toBe( 'WordPress is created by a worldwide team of passionate individuals.Get involved in WordPress.' );
	expect( section.findAll( 'a' ).map( ( a ) => [ a.text(), a.attributes( 'href' ) ] ) ).toEqual( [
		[ 'worldwide team', 'https://wordpress.org/about/' ],
		[ 'Get involved in WordPress.', 'https://make.wordpress.org/contribute/' ],
	] );
	expect( section.find( 'br' ).exists() ).toBe( true );
} );

test( 'no credits: nothing more than the fallback', async () => {
	const wrapper = await mountAbout( credits( null ) );
	expect( wrapper.find( 'hr' ).exists() ).toBe( false );
	expect( wrapper.findAll( '.about__section' ) ).toHaveLength( 1 );
} );

test( 'credits: the invitation to see your name, with the link', async () => {
	const wrapper = await mountAbout( credits( fullCredits() ) );
	const paragraph = wrapper.find( '.about__section.has-1-column p' );
	expect( paragraph.text() ).toBe( 'Want to see your name in lights on this page? Get involved in WordPress.' );
	expect( paragraph.find( 'a' ).attributes( 'href' ) ).toBe( 'https://make.wordpress.org/contribute/' );
} );

test( 'the four blocks in order, between rules, the first large', async () => {
	const wrapper = await mountAbout( credits( fullCredits() ) );
	const root = wrapper.find( '.about__container' );
	const kinds = [ ...root.element.children ].map( ( element ) => element.tagName === 'HR' ? ( element.classList.contains( 'is-large' ) ? 'hr.is-large' : 'hr' ) : null ).filter( Boolean );
	expect( kinds ).toEqual( [ 'hr.is-large', 'hr', 'hr', 'hr' ] );
	const sections = wrapper.findAll( '.about__container > .about__section' );
	expect( sections ).toHaveLength( 5 );
	expect( sections.slice( 1 ).map( ( s ) => s.find( 'h2' ).text() ) ).toEqual( [ 'Project Leadership', 'Core Contributors to WordPress 6.5', 'Translators', 'External Libraries' ] );
	expect( sections.slice( 1 ).map( ( s ) => s.find( '.column' ).classes( 'is-edge-to-edge' ) ) ).toEqual( [ true, false, false, false ] );
} );

test( 'a people group: the list, its id and compact class', async () => {
	const wrapper = await mountAbout( credits( fullCredits() ) );
	const lists = wrapper.findAll( 'ul.wp-people-group' );
	expect( lists.map( ( ul ) => ul.attributes( 'id' ) ) ).toEqual( [ 'wp-people-group-core-developers', 'wp-people-group-contributing-developers', 'wp-people-group-props' ] );
	expect( lists.map( ( ul ) => ul.classes( 'compact' ) ) ).toEqual( [ false, true, true ] );
} );

test( 'a group without a title has no heading', async () => {
	const wrapper = await mountAbout( credits( fullCredits() ) );
	const column = wrapper.findAll( '.about__container > .about__section' )[ 1 ].find( '.column' );
	expect( column.findAll( 'h2.wp-people-group-title' ) ).toHaveLength( 1 );
	expect( column.findAll( 'ul' ) ).toHaveLength( 2 );
} );

test( 'a person: id, profile link, avatar with srcset, name and title', async () => {
	const wrapper = await mountAbout( credits( fullCredits() ) );
	const item = wrapper.find( 'li#wp-person-matt.wp-person' );
	const link = item.find( 'a.web' );
	expect( link.attributes( 'href' ) ).toBe( 'https://profiles.wordpress.org/matt/' );
	expect( link.text() ).toBe( 'Matt Mullenweg' );
	const image = link.find( 'span.wp-person-avatar > img.gravatar' );
	expect( image.attributes( 'src' ) ).toBe( 'https://secure.gravatar.com/avatar/matt?s=160' );
	expect( image.attributes( 'srcset' ) ).toBe( 'https://secure.gravatar.com/avatar/matt?s=320 2x' );
	expect( image.attributes( 'alt' ) ).toBe( '' );
	expect( item.find( 'span.title' ).text() ).toBe( 'Project Lead' );
} );

test( 'a person without a title has no title span', async () => {
	const wrapper = await mountAbout( credits( fullCredits() ) );
	expect( wrapper.find( 'li#wp-person-ana' ).find( 'span.title' ).exists() ).toBe( false );
	expect( wrapper.find( 'li#wp-person-ana a.web' ).text() ).toBe( 'Ana Díaz' );
} );

test( 'a list group: its markup with the links kept', async () => {
	const wrapper = await mountAbout( credits( fullCredits() ) );
	const paragraph = wrapper.findAll( 'p.wp-credits-list' )[ 0 ];
	expect( paragraph.text() ).toBe( 'Dee, Eli' );
	expect( paragraph.findAll( 'a' ).map( ( a ) => a.attributes( 'href' ) ) ).toEqual( [ 'https://profiles.wordpress.org/dee/', 'https://profiles.wordpress.org/eli/' ] );
} );

test( 'a library link that is not safe becomes text', async () => {
	const wrapper = await mountAbout( credits( fullCredits() ) );
	const paragraph = wrapper.findAll( 'p.wp-credits-list' )[ 1 ];
	expect( paragraph.findAll( 'a' ).map( ( a ) => a.attributes( 'href' ) ) ).toEqual( [ 'https://example.org/lib' ] );
	expect( paragraph.text() ).toBe( 'Lib, Bad' );
} );

test( 'names and titles as text', async () => {
	const hostile = { blocks: [ { id: 'core', groups: [ peopleGroup( 'g', HOSTILE, false, [ person( 'x', HOSTILE, HOSTILE ) ] ) ] } ] };
	const wrapper = await mountAbout( credits( hostile ) );
	expect( wrapper.find( 'h2.wp-people-group-title' ).text() ).toBe( HOSTILE );
	expect( wrapper.find( 'a.web' ).text() ).toBe( HOSTILE );
	expect( wrapper.find( 'span.title' ).text() ).toBe( HOSTILE );
	expect( wrapper.find( 'img[onerror]' ).exists() ).toBe( false );
	expect( window.__ran ).toBeUndefined();
} );

test( 'a block without groups prints its empty section', async () => {
	const wrapper = await mountAbout( credits( { blocks: [ { id: 'core', groups: [] }, { id: 'props', groups: [] } ] } ) );
	const sections = wrapper.findAll( '.about__container > .about__section' );
	expect( sections ).toHaveLength( 3 );
	expect( sections[ 1 ].find( '.column' ).element.children ).toHaveLength( 0 );
	expect( wrapper.findAll( 'hr' ) ).toHaveLength( 2 );
} );
