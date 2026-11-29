/** @jest-environment jsdom */
// The Help panel of Site Health: the classic screen's Overview tab and its sidebar
// (wp-admin/site-health.php), which WordPress registers for the page and the router sends; the
// page's own help is the same, core's strings byte for byte, for when the router sends none.
import { expect, test } from '@jest/globals';
import { openHelp, titles, selected, flat } from '../../helpers/help-tabs.mjs';
import * as page from '../../../site/components/core/site-health.js';

const OVERVIEW = [
	'This screen allows you to obtain a health diagnosis of your site, and displays an overall rating of the status of your installation.',
	'In the Status tab, you can see critical information about your WordPress configuration, along with anything else that requires your attention.',
	'In the Info tab, you will find all the details about the configuration of your WordPress site, server, and database. There is also an export feature that allows you to copy all of the information about your site to the clipboard, to help solve problems on your site when obtaining support.',
];
const ROUTER = {
	tabs: [ { id: 'overview', title: 'Overview', priority: 10, content: OVERVIEW.map( ( text ) => '<p>' + text + '</p>' ).join( '' ) } ],
	sidebar: '<p><strong>For more information:</strong></p><p><a href="https://wordpress.org/documentation/article/site-health-screen/">Documentation on Site Health tool</a></p>',
};

test( 'help: the page\'s own Overview tab, selected, with the three paragraphs', () => {
	const wrapper = openHelp( page.help, null, { data: {} } );
	expect( [ titles( wrapper ), selected( wrapper ), wrapper.findAll( '#tab-panel-overview p' ).map( ( p ) => flat( p ) ) ] ).toEqual( [ [ 'Overview' ], [ 'Overview' ], OVERVIEW ] );
} );

test( 'help: the page\'s own sidebar links the Site Health documentation', () => {
	const wrapper = openHelp( page.help, null, { data: {} } );
	expect( [ flat( wrapper.find( '.contextual-help-sidebar strong' ) ), wrapper.findAll( '.contextual-help-sidebar a' ).map( ( a ) => [ a.text(), a.attributes( 'href' ) ] ) ] ).toEqual( [
		'For more information:', [ [ 'Documentation on Site Health tool', 'https://wordpress.org/documentation/article/site-health-screen/' ] ],
	] );
} );

test( 'help: the router\'s Overview and sidebar, which WordPress registers, take the place of the page\'s', () => {
	const wrapper = openHelp( page.help, ROUTER, { data: {} } );
	expect( [ titles( wrapper ), wrapper.findAll( '#tab-panel-overview p' ).map( ( p ) => flat( p ) ), wrapper.findAll( '.contextual-help-sidebar a' ).map( ( a ) => a.text() ) ] ).toEqual( [
		[ 'Overview' ], OVERVIEW, [ 'Documentation on Site Health tool' ],
	] );
} );
