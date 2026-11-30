/** @jest-environment jsdom */
// The Help panel of Compare Revisions. The tab and the sidebar come from the router (WordPress
// registers them for the screen, as wp-admin/revision.php adds them); the part shows them as the
// classic panel does: one tab, Overview, and the sidebar.
import { expect, test } from '@jest/globals';
import { openHelp, titles, selected } from '../../helpers/help-tabs.mjs';

const REVISIONS = {
	tabs: [
		{
			id: 'revisions-overview',
			title: 'Overview',
			priority: 10,
			content: '<p>This screen is used for managing your content revisions.</p><p>Revisions are saved copies of your post or page, which are periodically created as you update your content. The red text on the left shows the content that was removed. The green text on the right shows the content that was added.</p><p>From this screen you can review, compare, and restore revisions:</p><ul><li>To navigate between revisions, <strong>drag the slider handle left or right</strong> or <strong>use the Previous or Next buttons</strong>.</li><li>Compare two different revisions by <strong>selecting the &#8220;Compare any two revisions&#8221; box</strong> to the side.</li><li>To restore a revision, <strong>click Restore This Revision</strong>.</li></ul>',
		},
	],
	sidebar: '<p><strong>For more information:</strong></p><p><a href="https://wordpress.org/documentation/article/revisions/">Revisions Management</a></p><p><a href="https://wordpress.org/support/forums/">Support forums</a></p>',
};

const open = () => openHelp( null, REVISIONS, { data: {} } );

test( 'one tab, Overview, selected and shown', () => {
	const wrapper = open();
	expect( [ titles( wrapper ), selected( wrapper ) ] ).toEqual( [ [ 'Overview' ], [ 'Overview' ] ] );
	expect( wrapper.find( '#tab-panel-revisions-overview' ).attributes( 'hidden' ) ).toBeUndefined();
	expect( wrapper.find( '#tab-panel-revisions-overview' ).text() ).toContain( 'This screen is used for managing your content revisions.' );
	expect( wrapper.find( '#tab-panel-revisions-overview li strong' ).text() ).toBe( 'drag the slider handle left or right' );
	expect( wrapper.find( '#tab-panel-revisions-overview' ).text() ).toContain( 'selecting the “Compare any two revisions” box' );
} );

test( 'the sidebar links to Revisions Management and the forums', () => {
	const wrapper = open();
	expect( wrapper.findAll( '.contextual-help-sidebar a' ).map( ( link ) => [ link.text(), link.attributes( 'href' ) ] ) ).toEqual( [
		[ 'Revisions Management', 'https://wordpress.org/documentation/article/revisions/' ],
		[ 'Support forums', 'https://wordpress.org/support/forums/' ],
	] );
} );

test( 'the Help button opens the panel and reports aria-expanded', async () => {
	const wrapper = open();
	const button = wrapper.find( '#contextual-help-link' );
	expect( button.attributes( 'aria-expanded' ) ).toBe( 'false' );
	await button.trigger( 'click' );
	expect( button.attributes( 'aria-expanded' ) ).toBe( 'true' );
	expect( wrapper.find( '#screen-meta' ).attributes( 'hidden' ) ).toBeUndefined();
} );
