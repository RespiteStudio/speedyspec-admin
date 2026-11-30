/** @jest-environment jsdom */
// The Help panel of Available Tools. The tab comes from the router (WordPress registers it for the
// screen, wp-admin/tools.php): the Categories and Tags Converter, with the documentation in the
// sidebar. The page adds no help of its own.
import { expect, test } from '@jest/globals';
import { openHelp, titles, selected, flat } from '../../helpers/help-tabs.mjs';
import * as page from '../../../site/components/core/tools.js';

const CONVERTER = {
	id: 'converter',
	title: 'Categories and Tags Converter',
	priority: 10,
	content: '<p>Categories have hierarchy, meaning that you can nest sub-categories. Tags do not have hierarchy and cannot be nested. Sometimes people start out using one on their posts, then later realize that the other would work better for their content.</p><p>The Categories and Tags Converter link on this screen will take you to the Import screen, where that Converter is one of the plugins you can install. Once that plugin is installed, the Activate Plugin &amp; Run Importer link will take you to a screen where you can choose to convert tags into categories or vice versa.</p>',
};
const SIDEBAR = '<p><strong>For more information:</strong></p><p><a href="https://wordpress.org/documentation/article/tools-screen/">Documentation on Tools</a></p><p><a href="https://wordpress.org/support/forums/">Support forums</a></p>';

test( 'help: the page adds no tabs of its own', () => {
	expect( page.help ).toBeUndefined();
} );

test( 'help: the converter tab, selected, with its two paragraphs', () => {
	const wrapper = openHelp( null, { tabs: [ CONVERTER ], sidebar: SIDEBAR }, { data: {} } );
	expect( [ titles( wrapper ), selected( wrapper ), flat( wrapper.find( '#tab-panel-converter' ) ) ] ).toEqual( [
		[ 'Categories and Tags Converter' ],
		[ 'Categories and Tags Converter' ],
		expect.stringContaining( 'the Activate Plugin & Run Importer link will take you to a screen' ),
	] );
} );

test( 'help: the sidebar\'s documentation and support links', () => {
	const wrapper = openHelp( null, { tabs: [ CONVERTER ], sidebar: SIDEBAR }, { data: {} } );
	expect( wrapper.findAll( '.contextual-help-sidebar a' ).map( ( a ) => [ a.text(), a.attributes( 'href' ) ] ) ).toEqual( [
		[ 'Documentation on Tools', 'https://wordpress.org/documentation/article/tools-screen/' ],
		[ 'Support forums', 'https://wordpress.org/support/forums/' ],
	] );
} );
