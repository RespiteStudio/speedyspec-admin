/** @jest-environment jsdom */
// The Help panel of Import. The tab comes from the router (WordPress registers it for the screen,
// wp-admin/import.php): Overview, with the documentation in the sidebar. The page adds no help of
// its own.
import { expect, test } from '@jest/globals';
import { openHelp, titles, selected, flat } from '../../helpers/help-tabs.mjs';
import * as page from '../../../site/components/core/import.js';

const OVERVIEW = {
	id: 'overview',
	title: 'Overview',
	priority: 10,
	content: '<p>This screen lists links to plugins to import data from blogging/content management platforms. Choose the platform you want to import from, and click Install Now when you are prompted in the popup window. If your platform is not listed, click the link to search the plugin directory for other importer plugins to see if there is one for your platform.</p><p>In previous versions of WordPress, all importers were built-in. They have been turned into plugins since most people only use them once or infrequently.</p>',
};
const SIDEBAR = '<p><strong>For more information:</strong></p><p><a href="https://wordpress.org/documentation/article/tools-import-screen/">Documentation on Import</a></p><p><a href="https://wordpress.org/support/forums/">Support forums</a></p>';

test( 'help: the page adds no tabs of its own', () => {
	expect( page.help ).toBeUndefined();
} );

test( 'help: Overview, selected, with its two paragraphs', () => {
	const wrapper = openHelp( null, { tabs: [ OVERVIEW ], sidebar: SIDEBAR }, { data: {} } );
	expect( [ titles( wrapper ), selected( wrapper ), flat( wrapper.find( '#tab-panel-overview' ) ) ] ).toEqual( [
		[ 'Overview' ],
		[ 'Overview' ],
		expect.stringContaining( 'They have been turned into plugins since most people only use them once or infrequently.' ),
	] );
} );

test( 'help: the sidebar\'s documentation and support links', () => {
	const wrapper = openHelp( null, { tabs: [ OVERVIEW ], sidebar: SIDEBAR }, { data: {} } );
	expect( wrapper.findAll( '.contextual-help-sidebar a' ).map( ( a ) => [ a.text(), a.attributes( 'href' ) ] ) ).toEqual( [
		[ 'Documentation on Import', 'https://wordpress.org/documentation/article/tools-import-screen/' ],
		[ 'Support forums', 'https://wordpress.org/support/forums/' ],
	] );
} );
