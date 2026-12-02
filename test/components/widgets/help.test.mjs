/** @jest-environment jsdom */
// The Help panel of Widgets (W17). The tabs come from the router (WordPress registers classic's
// help for widgets.php, and the Custom HTML widget's tab): Overview, Removing and Reusing, Missing
// Widgets, Custom HTML Widget, and the sidebar. The page adds no help of its own.
import { expect, test } from '@jest/globals';
import { flat, openHelp, selected, titles } from '../../helpers/help-tabs.mjs';
import * as page from '../../../site/components/core/widgets.js';

const OVERVIEW = { id: 'overview', title: 'Overview', priority: 10, content: '<p>Widgets are independent sections of content that can be placed into any widgetized area provided by your theme (commonly called sidebars).</p>' };
const REUSING = { id: 'removing-reusing', title: 'Removing and Reusing', priority: 10, content: '<p>If you want to remove the widget but save its setting for possible future use, just drag it into the Inactive Widgets area.</p>' };
const MISSING = { id: 'missing-widgets', title: 'Missing Widgets', priority: 10, content: '<p>Many themes show some sidebar widgets by default until you edit your sidebars.</p>' };
const CUSTOM_HTML = { id: 'custom_html_widget', title: 'Custom HTML Widget', priority: 10, content: '<p>Use the Custom HTML widget to add arbitrary HTML code to your widget areas.</p>' };
const SIDEBAR = '<p><strong>For more information:</strong></p><p><a href="https://wordpress.org/documentation/article/appearance-widgets-screen-classic-editor/">Documentation on Widgets</a></p><p><a href="https://wordpress.org/support/forums/">Support forums</a></p>';

test( 'help: the page adds no tabs of its own', () => {
	expect( page.help ).toBeUndefined();
} );

test( 'help: the three tabs and Custom HTML Widget, the first selected, and the sidebar', () => {
	const wrapper = openHelp( null, { tabs: [ OVERVIEW, REUSING, MISSING, CUSTOM_HTML ], sidebar: SIDEBAR }, { data: {} } );
	expect( [ titles( wrapper ), selected( wrapper ), flat( wrapper.find( '#tab-panel-overview' ) ), wrapper.findAll( '.contextual-help-sidebar a' ).map( ( a ) => a.text() ) ] ).toEqual( [
		[ 'Overview', 'Removing and Reusing', 'Missing Widgets', 'Custom HTML Widget' ],
		[ 'Overview' ],
		expect.stringContaining( 'Widgets are independent sections of content' ),
		[ 'Documentation on Widgets', 'Support forums' ],
	] );
} );
