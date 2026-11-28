/** @jest-environment jsdom */
// core/about with the Privacy and Get Involved tabs (wp-admin/privacy.php, contribute.php), the
// page's container, body class and slots.
import { afterEach, beforeEach, expect, test } from '@jest/globals';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { h } from 'vue';
import { aboutData, loadContracts, mountAbout } from './data.mjs';

const bodyClass = document.body.className;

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

test( 'the page: div.about__container with the header, then the tab', async () => {
	const wrapper = await mountAbout( aboutData( 'privacy' ) );
	const root = wrapper.find( 'div.about__container' );
	expect( root.exists() ).toBe( true );
	expect( root.find( '.about__header h1' ).text() ).toBe( 'Privacy' );
	expect( root.find( 'nav.about__header-navigation' ).exists() ).toBe( true );
	expect( root.find( '.about__section' ).exists() ).toBe( true );
} );

test( 'the body has the data\'s class while the page is shown, and not after', async () => {
	const wrapper = await mountAbout( aboutData( 'privacy' ) );
	expect( document.body.classList.contains( 'privacy-php' ) ).toBe( true );
	wrapper.unmount();
	expect( document.body.classList.contains( 'privacy-php' ) ).toBe( false );
} );

test( 'a class that is not one token is not added', async () => {
	await mountAbout( aboutData( 'privacy', 'site', { bodyClasses: [ 'privacy-php', 'two words' ] } ) );
	expect( document.body.classList.contains( 'privacy-php' ) ).toBe( true );
	expect( document.body.classList.contains( 'two' ) ).toBe( false );
} );

test( 'the stylesheet the page needs is about', async () => {
	const { stylesheets } = await import( '../../../site/components/core/about.js' );
	expect( stylesheets ).toEqual( [ 'about' ] );
} );

test( 'Privacy: the image and the three paragraphs with the two links', async () => {
	const wrapper = await mountAbout( aboutData( 'privacy' ) );
	const section = wrapper.find( '.about__section.has-2-columns.is-wider-right' );
	const image = section.find( '.column.about__image img.privacy-image' );
	expect( image.attributes( 'src' ) ).toBe( '/wp-admin/images/privacy.svg?ver=6.5' );
	expect( image.attributes( 'alt' ) ).toBe( '' );
	const paragraphs = section.findAll( '.column.is-vertically-aligned-center p' );
	expect( paragraphs.map( ( p ) => p.text() ) ).toEqual( [
		'From time to time, your WordPress site may send data to WordPress.org — including, but not limited to — the version you are using, and a list of installed plugins and themes.',
		'This data is used to provide general enhancements to WordPress, which includes helping to protect your site by finding and automatically installing new updates. It is also used to calculate statistics, such as those shown on the WordPress.org stats page.',
		'WordPress.org takes privacy and transparency very seriously. To learn more about what data is collected, and how it is used, please visit the WordPress.org Privacy Policy.',
	] );
	const links = section.findAll( 'p a' );
	expect( links.map( ( a ) => [ a.text(), a.attributes( 'href' ) ] ) ).toEqual( [
		[ 'WordPress.org stats page', 'https://wordpress.org/about/stats/' ],
		[ 'the WordPress.org Privacy Policy', 'https://wordpress.org/about/privacy/' ],
	] );
} );

test( 'Get Involved: the lists, with the first words in strong', async () => {
	const wrapper = await mountAbout( aboutData( 'contribute' ) );
	const sections = wrapper.findAll( '.about__section' );
	expect( sections ).toHaveLength( 4 );
	const lists = wrapper.findAll( 'ul' );
	expect( lists.map( ( list ) => list.findAll( 'li' ).length ) ).toEqual( [ 3, 10, 4, 2 ] );
	expect( lists[ 0 ].findAll( 'li' ).map( ( li ) => li.text() ) ).toEqual( [ 'Be part of a global open source community.', 'Apply your skills or learn new ones.', 'Grow your network and make friends.' ] );
	const noCode = lists[ 1 ].findAll( 'li' );
	expect( noCode.map( ( li ) => li.find( 'strong' ).text() ) ).toEqual( [ 'Share', 'Write', 'Translate', 'Create', 'Promote', 'Curate', 'Organize', 'Lend', 'Edit', 'Explore' ] );
	expect( noCode[ 0 ].text() ).toBe( 'Share your knowledge in the WordPress support forums.' );
	expect( noCode[ 9 ].text() ).toBe( 'Explore ways to reduce the environmental impact of websites.' );
	const code = lists[ 2 ].findAll( 'li' );
	expect( code.map( ( li ) => li.find( 'strong' ).text() ) ).toEqual( [ 'Find', 'Test', 'Write', 'Contribute' ] );
	expect( code[ 3 ].text() ).toBe( 'Contribute to the code, improve the UX, and test the WordPress app.' );
	const languages = lists[ 3 ].findAll( 'li' );
	expect( languages.map( ( li ) => li.text() ) ).toEqual( [
		'WordPress Core and Block Editor: HTML, CSS, PHP, SQL, JavaScript, and React.',
		'WordPress app: Kotlin, Java, Swift, Objective-C, Vue, Python, and TypeScript.',
	] );
	expect( languages.some( ( li ) => li.find( 'strong' ).exists() ) ).toBe( false );
} );

test( 'Get Involved: the headings, the paragraphs, the three images and the link to the teams', async () => {
	const wrapper = await mountAbout( aboutData( 'contribute' ) );
	expect( wrapper.findAll( 'h2' ).map( ( h2 ) => [ h2.text(), h2.classes( 'is-smaller-heading' ) ] ) ).toEqual( [
		[ 'No-code contribution', true ],
		[ 'Code-based contribution', true ],
		[ 'Shape the future of the web with WordPress', false ],
	] );
	const texts = wrapper.findAll( 'p' ).map( ( p ) => p.text() );
	expect( texts[ 0 ] ).toBe( 'Do you use WordPress for work, for personal projects, or even just for fun? You can help shape the long-term success of the open source project that powers millions of websites around the world.' );
	expect( texts ).toContain( 'WordPress may thrive on technical contributions, but you don’t have to code to contribute. Here are some of the ways you can make an impact without writing a single line of code:' );
	expect( texts ).toContain( 'If you do code, or want to learn how, you can contribute technically in numerous ways:' );
	expect( texts ).toContain( 'Finding the area that aligns with your skills and interests is the first step toward meaningful contribution. With more than 20 Make WordPress teams working on different parts of the open source WordPress project, there’s a place for everyone, no matter what your skill set is.' );
	const images = wrapper.findAll( 'img' );
	expect( images.map( ( image ) => image.attributes( 'src' ) ) ).toEqual( [ 'contribute-main', 'contribute-no-code', 'contribute-code' ].map( ( name ) => '/wp-admin/images/' + name + '.svg?ver=6.5' ) );
	expect( images.every( ( image ) => image.attributes( 'alt' ) === '' && image.attributes( 'width' ) === '290' && image.attributes( 'height' ) === '290' ) ).toBe( true );
	const link = wrapper.find( '.about__section.is-feature.has-subtle-background-color a' );
	expect( link.text() ).toBe( 'Find your team →' );
	expect( link.attributes( 'href' ) ).toBe( 'https://make.wordpress.org/contribute/' );
} );

test( 'before-content and after-content render a slotted part with the data, around the header and the tab', async () => {
	const Part = ( name ) => ( { props: [ 'data' ], render() { return h( 'p', { class: name }, name + ':' + this.data.tab ); } } );
	globalThis.__modules[ '/slot/before.js' ] = { default: Part( 'before' ) };
	globalThis.__modules[ '/slot/after.js' ] = { default: Part( 'after' ) };
	contracts.configure( { replacements: {}, slots: { 'core/about': {
		'before-content': [ { module: '/slot/before.js' } ],
		'after-content': [ { module: '/slot/after.js' } ],
	} } } );
	const wrapper = await mountAbout( aboutData( 'privacy' ) );
	const root = wrapper.find( '.about__container' );
	expect( root.find( 'p.before' ).text() ).toBe( 'before:privacy' );
	expect( root.find( 'p.after' ).text() ).toBe( 'after:privacy' );
	const children = [ ...root.element.children ].map( ( element ) => element.className.split( ' ' )[ 0 ] );
	expect( children[ 0 ] ).toBe( 'before' );
	expect( children.at( -1 ) ).toBe( 'after' );
	expect( children.indexOf( 'about__header' ) ).toBe( 1 );
} );

test( 'the tabs What\'s New and Credits render the header and no content yet (the map is extended by their parts)', async () => {
	const wrapper = await mountAbout( aboutData( 'credits' ) );
	expect( wrapper.find( '.about__header h1' ).text() ).toBe( 'Contributors' );
	expect( wrapper.find( '.about__section' ).exists() ).toBe( false );
} );
