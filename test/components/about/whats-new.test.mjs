/** @jest-environment jsdom */
// core/about, the What's New tab (wp-admin/about.php): the welcome, the features of the release
// the page knows, the cards, the badge and the return links.
import { afterEach, beforeEach, expect, test } from '@jest/globals';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { aboutData, loadContracts, mountAbout } from './data.mjs';

const bodyClass = document.body.className;
const release = ( over = {} ) => aboutData( 'about', 'site', { release: '7.1', version: { display: '7.1', major: '7.1' }, heading: { title: 'WordPress 7.1', inPage: true }, ...over } );

beforeEach( async () => {
	window.history.pushState( {}, '', '/wp-admin/about.php' );
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
} );
afterEach( () => {
	resetContracts();
	contracts.configure( { replacements: {}, slots: {} } );
	document.body.className = bodyClass;
	document.body.innerHTML = '';
	window.history.pushState( {}, '', '/' );
} );

test( 'the welcome is from the major version, with the subheading', async () => {
	const wrapper = await mountAbout( release() );
	const first = wrapper.findAll( '.about__section' )[ 0 ];
	expect( first.find( 'h2' ).text() ).toBe( 'Welcome to WordPress 7.1' );
	expect( first.find( 'p.is-subheading' ).text() ).toMatch( /^WordPress 7\.1 makes styling and collaborating easier\./ );
	expect( first.find( 'p.is-subheading' ).text() ).toContain( 'wherever you’re working.' );
} );

test( 'release 7.1: the four feature headings, in order', async () => {
	const wrapper = await mountAbout( release() );
	const headings = wrapper.findAll( '.about__section.has-2-columns h3' ).map( ( h3 ) => h3.text() );
	expect( headings.slice( 0, 4 ) ).toEqual( [ 'Apply responsive styles', 'Admin bar, now in every editor', 'A new way to crop', 'Inline notes with mentions and rich text' ] );
	expect( headings.slice( 4, 6 ) ).toEqual( [ 'Improved media handling', 'Accessibility' ] );
} );

test( 'release 7.1: the six images, four feature images from s.w.org and two icons', async () => {
	const wrapper = await mountAbout( release() );
	const images = wrapper.findAll( '.about__image img' ).filter( ( image ) => image.attributes( 'src' ).startsWith( 'https://s.w.org/' ) );
	expect( images.map( ( image ) => image.attributes( 'src' ) ) ).toEqual( [ 1, 2, 3, 4 ].map( ( n ) => 'https://s.w.org/images/core/7.1/about-feature-0' + n + '.webp?ver=20260814' ) );
	expect( images.every( ( image ) => image.attributes( 'alt' ) === '' ) ).toBe( true );
	expect( wrapper.findAll( '.about__image svg[aria-hidden="true"]' ) ).toHaveLength( 4 );
} );

test( 'release 7.1: the feature text, with its first line in strong', async () => {
	const wrapper = await mountAbout( release() );
	const crop = wrapper.findAll( '.about__section.has-2-columns' )[ 2 ];
	expect( crop.find( 'strong' ).text() ).toBe( 'One dedicated workflow for editing your images.' );
	expect( crop.find( 'p' ).text() ).toContain( 'A new media editor modal replaces the old inline cropping tool' );
	const notes = wrapper.findAll( '.about__section.has-2-columns' )[ 3 ];
	expect( notes.find( 'p' ).text() ).toContain( 'Type “@” to pull up a list of collaborators' );
} );

test( 'another release omits the features, and keeps the cards', async () => {
	const wrapper = await mountAbout( release( { release: '7.2', version: { display: '7.2', major: '7.2' } } ) );
	const headings = wrapper.findAll( 'h3' ).map( ( h3 ) => h3.text() );
	expect( headings ).not.toContain( 'Apply responsive styles' );
	expect( headings ).not.toContain( 'Accessibility' );
	expect( headings ).toContain( 'Learn more about WordPress 7.2' );
	expect( wrapper.findAll( 'h4' ).map( ( h4 ) => h4.text() ) ).toEqual( [ 'WordPress 7.2 Release Notes', 'WordPress 7.2 Field Guide' ] );
} );

test( 'another release keeps the welcome and omits the 7.1 subheading', async () => {
	const wrapper = await mountAbout( release( { release: '7.2', version: { display: '7.2', major: '7.2' } } ) );
	const first = wrapper.findAll( '.about__section' )[ 0 ];
	expect( first.find( 'h2' ).text() ).toBe( 'Welcome to WordPress 7.2' );
	expect( wrapper.find( 'p.is-subheading' ).exists() ).toBe( false );
} );

test( 'another release omits the 7.1 badge, and keeps Learn more', async () => {
	const wrapper = await mountAbout( release( { release: '7.2', version: { display: '7.2', major: '7.2' } } ) );
	const section = wrapper.find( '.about__section.has-3-columns' );
	expect( section.find( 'img' ).exists() ).toBe( false );
	expect( section.find( 'h3' ).text() ).toBe( 'Learn more about WordPress 7.2' );
} );

test( 'And much more: the paragraph and the button to the release page', async () => {
	const wrapper = await mountAbout( release() );
	const section = wrapper.find( '.about__section.is-feature.has-subtle-background-color' );
	expect( section.find( 'h3.is-section-header' ).text() ).toBe( 'And much more' );
	expect( section.find( 'p' ).text() ).toBe( 'For a comprehensive overview of all the new features and enhancements in WordPress 7.1, please visit the feature-showcase website.' );
	const button = section.find( 'a.button.button-primary.button-hero' );
	expect( button.text() ).toBe( 'See everything new' );
	expect( button.attributes( 'href' ) ).toBe( 'https://wordpress.org/news/2024/03/regina/' );
} );

test( 'release 7.1: the badge image has the heading as its alt', async () => {
	const wrapper = await mountAbout( release() );
	const badge = wrapper.find( '.about__section.has-3-columns img' );
	expect( badge.attributes( 'src' ) ).toBe( '/wp-admin/images/about-release-badge.svg?ver=7.1' );
	expect( badge.attributes( 'alt' ) ).toBe( 'WordPress 7.1' );
} );

test( 'Learn more: the heading and the two Learn WordPress links', async () => {
	const wrapper = await mountAbout( release() );
	const section = wrapper.find( '.about__section.has-3-columns' );
	expect( section.find( 'h3' ).text() ).toBe( 'Learn more about WordPress 7.1' );
	expect( section.findAll( 'p a' ).map( ( a ) => [ a.text(), a.attributes( 'href' ) ] ) ).toEqual( [
		[ 'Learn WordPress', 'https://learn.wordpress.org/' ],
		[ 'interactive workshops', 'https://learn.wordpress.org/online-workshops/' ],
	] );
} );

test( 'the release notes and field guide cards link to the data\'s addresses', async () => {
	const wrapper = await mountAbout( release() );
	expect( wrapper.findAll( 'h4 a' ).map( ( a ) => [ a.text(), a.attributes( 'href' ) ] ) ).toEqual( [
		[ 'WordPress 7.1 Release Notes', 'https://wordpress.org/documentation/wordpress-version/version-6-5/' ],
		[ 'WordPress 7.1 Field Guide', 'https://make.wordpress.org/core/2024/03/04/wordpress-6-5-field-guide/' ],
	] );
	expect( wrapper.findAll( 'h4' ).map( ( h4 ) => h4.attributes( 'style' ) ) ).toEqual( [ 'margin-top: calc(var(--gap) / 2); margin-bottom: calc(var(--gap) / 2);', 'margin-top: calc(var(--gap) / 2); margin-bottom: calc(var(--gap) / 2);' ] );
	const paragraphs = wrapper.findAll( '.about__section.has-2-columns' ).filter( ( s ) => s.find( 'h4' ).exists() )[ 0 ].findAll( 'p' );
	expect( paragraphs[ 0 ].text() ).toMatch( /^Read the WordPress 7\.1 Release Notes for information on installation/ );
} );

test( 'one return link', async () => {
	const wrapper = await mountAbout( release() );
	const links = wrapper.findAll( '.return-to-dashboard a' );
	expect( links.map( ( a ) => [ a.text(), a.attributes( 'href' ) ] ) ).toEqual( [ [ 'Go to Updates', '/wp-admin/update-core.php' ] ] );
	expect( wrapper.find( '.return-to-dashboard' ).text() ).toBe( 'Go to Updates' );
} );

test( 'two return links are joined by a bar, in order', async () => {
	const wrapper = await mountAbout( release( { returnLinks: [ { path: 'update-core.php', label: 'Go to Dashboard → Updates' }, { path: 'index.php', label: 'Go to Dashboard → Home' } ] } ) );
	const links = wrapper.findAll( '.return-to-dashboard a' );
	expect( links.map( ( a ) => [ a.text(), a.attributes( 'href' ) ] ) ).toEqual( [ [ 'Go to Dashboard → Updates', '/wp-admin/update-core.php' ], [ 'Go to Dashboard → Home', '/wp-admin/index.php' ] ] );
	expect( wrapper.find( '.return-to-dashboard' ).text() ).toBe( 'Go to Dashboard → Updates | Go to Dashboard → Home' );
} );

test( 'return links in the network admin are under network', async () => {
	window.history.pushState( {}, '', '/wp-admin/network/about.php' );
	const wrapper = await mountAbout( release( { context: 'network', returnLinks: [ { path: 'network/update-core.php', label: 'Go to Updates' } ] } ), { path: 'network/about.php' } );
	expect( wrapper.find( '.return-to-dashboard a' ).attributes( 'href' ) ).toBe( '/wp-admin/network/update-core.php' );
} );
