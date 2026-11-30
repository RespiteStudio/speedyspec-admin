/** @jest-environment jsdom */
// The Help panel of Export. The tab comes from the router (WordPress registers it for the screen,
// wp-admin/export.php): Overview, with the documentation in the sidebar. The page adds no help of
// its own.
import { expect, test } from '@jest/globals';
import { openHelp, titles, selected, flat } from '../../helpers/help-tabs.mjs';
import * as page from '../../../site/components/core/export.js';

const OVERVIEW = {
	id: 'overview',
	title: 'Overview',
	priority: 10,
	content: '<p>You can export a file of your site&#8217;s content in order to import it into another installation or platform. The export file will be an XML file format called WXR. Posts, pages, comments, custom fields, categories, and tags can be included. You can choose for the WXR file to include only certain posts or pages by setting the dropdown filters to limit the export by category, author, date range by month, or publishing status.</p><p>Once generated, your WXR file can be imported by another WordPress site or by another blogging platform able to access this format.</p>',
};
const SIDEBAR = '<p><strong>For more information:</strong></p><p><a href="https://wordpress.org/documentation/article/tools-export-screen/">Documentation on Export</a></p><p><a href="https://wordpress.org/support/forums/">Support forums</a></p>';

test( 'help: the page adds no tabs of its own', () => {
	expect( page.help ).toBeUndefined();
} );

test( 'help: Overview, selected, with its two paragraphs', () => {
	const wrapper = openHelp( null, { tabs: [ OVERVIEW ], sidebar: SIDEBAR }, { data: {} } );
	expect( [ titles( wrapper ), selected( wrapper ), flat( wrapper.find( '#tab-panel-overview' ) ) ] ).toEqual( [
		[ 'Overview' ],
		[ 'Overview' ],
		expect.stringContaining( 'Once generated, your WXR file can be imported by another WordPress site or by another blogging platform able to access this format.' ),
	] );
} );

test( 'help: the sidebar\'s documentation and support links', () => {
	const wrapper = openHelp( null, { tabs: [ OVERVIEW ], sidebar: SIDEBAR }, { data: {} } );
	expect( wrapper.findAll( '.contextual-help-sidebar a' ).map( ( a ) => [ a.text(), a.attributes( 'href' ) ] ) ).toEqual( [
		[ 'Documentation on Export', 'https://wordpress.org/documentation/article/tools-export-screen/' ],
		[ 'Support forums', 'https://wordpress.org/support/forums/' ],
	] );
} );
