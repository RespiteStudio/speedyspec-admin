/** @jest-environment jsdom */
// The Privacy Policy Guide (core/privacy-policy-guide) as WordPress's data describes it
// (wp-admin/privacy-policy-guide.php): the tabs, the introduction, the guide's accordion and one
// per suggested policy, with its badge, its removed notice and its Copy button, the policy texts
// as inert markup with the copy's classes kept, the frame's title and the body classes, and a
// failed read.
import { afterEach, beforeEach, expect, test } from '@jest/globals';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import contract from '../../../site/contracts/core/privacy-policy-guide.js';
import { guideData, host, loadContracts, mountGuide, section, settle, TABS } from './data.mjs';

const bodyClass = document.body.className;

beforeEach( async () => {
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
} );
afterEach( () => {
	document.body.className = bodyClass;
	delete window.__ran;
	resetContracts();
} );

const text = ( wrapper ) => wrapper.text().replace( /\s+/g, ' ' ).trim();

test( 'the contract: a page, two segments, 1.0.0, data and page', () => {
	expect( [ contract.id, contract.version, contract.page, Object.keys( contract.props ), contract.emits ?? [] ] ).toEqual( [ 'core/privacy-policy-guide', '1.0.0', true, [ 'data', 'page' ], [] ] );
} );

test( 'page from data: the header, the intro, the guide\'s closed accordion and the policies\' heading', async () => {
	const wrapper = await mountGuide();
	const root = wrapper.find( '.wp-admin-privacy-policy-guide' );
	expect( [
		root.find( '.privacy-settings-header + hr.wp-header-end' ).exists(),
		root.find( '.privacy-settings-body > h2' ).text(),
		root.findAll( '.privacy-settings-body > h3.section-title' ).map( ( heading ) => heading.text() ),
		root.findAll( '.privacy-settings-body > p' ).length,
		root.find( '.privacy-settings-body > p' ).text(),
		root.find( '.privacy-settings-accordion #privacy-settings-accordion-block-privacy-policy-guide' ).element.hidden,
		root.find( '.privacy-settings-accordion [aria-controls="privacy-settings-accordion-block-privacy-policy-guide"] .title' ).text(),
		root.find( '.privacy-settings-body > hr.hr-separator' ).exists(),
		root.find( '.privacy-settings-accordion.wp-privacy-policy-guide' ).exists(),
	] ).toEqual( [ true, 'Privacy Policy Guide', [ 'Introduction', 'Policies' ], 4, 'This text template will help you to create your website’s privacy policy.', true, 'Privacy Policy Guide', true, true ] );
} );

test( 'page from data: the frame title and the body classes while shown', async () => {
	const wrapper = await mountGuide();
	expect( [ wrapper.record.titles, document.body.classList.contains( 'privacy-settings' ), document.body.classList.contains( 'privacy-policy-guide-php' ) ] ).toEqual( [ [ 'Privacy Policy Guide' ], true, true ] );
} );

test( 'page from data: the body classes go when the page goes', async () => {
	const wrapper = await mountGuide();
	wrapper.unmount();
	expect( document.body.classList.contains( 'privacy-policy-guide-php' ) ).toBe( false );
} );

test( 'tabs: Settings and the Policy Guide, the current one active with aria-current, under "Secondary menu"', async () => {
	const wrapper = await mountGuide();
	const nav = wrapper.find( '.privacy-settings-header nav.privacy-settings-tabs-wrapper' );
	const links = nav.findAll( 'a.privacy-settings-tab' );
	expect( [
		nav.attributes( 'aria-label' ),
		links.map( ( link ) => link.text() ),
		links.map( ( link ) => link.attributes( 'href' ) ),
		links.map( ( link ) => link.attributes( 'aria-current' ) ?? null ),
		links.map( ( link ) => link.classes( 'active' ) ),
	] ).toEqual( [ 'Secondary menu', [ 'Settings', 'Policy Guide' ], [ '/wp-admin/options-privacy.php', '/wp-admin/options-privacy.php?tab=policyguide' ], [ null, 'true' ], [ false, true ] ] );
} );

test( 'tabs: a user the tab refuses is linked to the guide\'s own screen', async () => {
	const wrapper = await mountGuide( guideData( { tabs: [ TABS[ 0 ], { ...TABS[ 1 ], path: 'privacy-policy-guide.php' } ] } ) );
	expect( wrapper.findAll( 'a.privacy-settings-tab' )[ 1 ].attributes( 'href' ) ).toBe( '/wp-admin/privacy-policy-guide.php' );
} );

test( 'the guide: core\'s content as inert markup, with the copy\'s classes kept', async () => {
	const wrapper = await mountGuide();
	const panel = wrapper.find( '#privacy-settings-accordion-block-privacy-policy-guide' );
	expect( [ panel.find( '.wp-suggested-text > h2' ).text(), panel.findAll( '.privacy-policy-tutorial' ).length ] ).toEqual( [ 'Who we are', 2 ] );
} );

test( 'a policy: its heading button, closed panel with the copy content, then the toolbar with Copied! and Copy', async () => {
	const wrapper = await mountGuide();
	const trigger = wrapper.find( '.wp-privacy-policy-guide h4.privacy-settings-accordion-heading button.privacy-settings-accordion-trigger' );
	const panel = wrapper.find( '#privacy-settings-accordion-block-1' );
	const button = panel.find( '.privacy-settings-accordion-actions button.privacy-text-copy.button' );
	expect( [
		trigger.attributes( 'aria-controls' ),
		trigger.find( '.title' ).text(),
		trigger.find( '.badge' ).exists(),
		panel.classes(),
		panel.element.hidden,
		panel.find( '.privacy-text-copy-content h2' ).text(),
		panel.find( '.privacy-settings-accordion-actions > span.success' ).attributes( 'aria-hidden' ),
		panel.find( '.privacy-settings-accordion-actions > span.success' ).classes( 'visible' ),
		button.attributes( 'type' ),
		button.find( 'span[aria-hidden="true"]' ).text(),
		button.find( 'span.screen-reader-text' ).text(),
	] ).toEqual( [ 'privacy-settings-accordion-block-1', 'WordPress', false, [ 'privacy-settings-accordion-panel', 'privacy-text-box-body' ], true, 'Comments', 'true', false, 'button', 'Copy suggested policy text to clipboard', 'Copy suggested policy text from WordPress.' ] );
} );

test( 'policy as inert html: the name is text, the policy runs nothing, the classes the copy needs are kept and no other', async () => {
	const wrapper = await mountGuide( guideData( { sections: [ section( 1, {
		pluginName: 'Detached <b>Fixture</b> <img src=x onerror="window.__ran=1">',
		policyHtml: '<p class="privacy-policy-tutorial notice notice-error">Fixture tutorial</p><p>Fixture policy <img src="x" onerror="window.__ran=1"><script>window.__ran=1</script> {{ 7 * 7 }}</p>',
	} ) ] } ) );
	const trigger = wrapper.find( '.wp-privacy-policy-guide button.privacy-settings-accordion-trigger' );
	const content = wrapper.find( '#privacy-settings-accordion-block-1 .privacy-text-copy-content' );
	expect( [
		trigger.find( '.title' ).text(),
		trigger.find( 'b' ).exists(),
		content.find( 'script' ).exists(),
		content.find( 'img' ).attributes( 'onerror' ),
		content.find( 'p' ).classes(),
		text( content ),
		window.__ran,
	] ).toEqual( [ 'Detached <b>Fixture</b> <img src=x onerror="window.__ran=1">', false, false, undefined, [ 'privacy-policy-tutorial' ], 'Fixture tutorialFixture policy {{ 7 * 7 }}', undefined ] );
} );

test( 'badges: Removed in red with the deactivated notice in the copy content and no Copy; Updated in blue with Copy', async () => {
	const wrapper = await mountGuide( guideData( { sections: [
		section( 1, { pluginName: 'Gone Plugin', badge: { kind: 'removed', text: 'Removed November 30, 2026.' }, removedNotice: 'You deactivated this plugin on November 30, 2026 and may no longer need this policy.', copy: null } ),
		section( 2, { pluginName: 'Changing Plugin', badge: { kind: 'updated', text: 'Updated November 30, 2026.' } } ),
	] } ) );
	const removed = wrapper.find( '[aria-controls="privacy-settings-accordion-block-1"]' );
	const updated = wrapper.find( '[aria-controls="privacy-settings-accordion-block-2"]' );
	const notice = wrapper.find( '#privacy-settings-accordion-block-1 .privacy-text-copy-content > .notice' );
	expect( [
		removed.find( '.badge' ).classes(),
		removed.find( '.badge' ).text(),
		notice.classes(),
		notice.find( 'p' ).text(),
		wrapper.find( '#privacy-settings-accordion-block-1 .privacy-settings-accordion-actions' ).exists(),
		updated.find( '.badge' ).classes(),
		updated.find( '.badge' ).text(),
		wrapper.find( '#privacy-settings-accordion-block-2 .privacy-text-copy-content > .notice' ).exists(),
		wrapper.find( '#privacy-settings-accordion-block-2 button.privacy-text-copy' ).exists(),
	] ).toEqual( [ [ 'badge', 'red' ], 'Removed November 30, 2026.', [ 'notice', 'notice-info', 'inline' ], 'You deactivated this plugin on November 30, 2026 and may no longer need this policy.', false, [ 'badge', 'blue' ], 'Updated November 30, 2026.', false, true ] );
} );

test( 'Copy: writes the policy without its tutorial, shows Copied! and says so', async () => {
	const wrapper = await mountGuide();
	await wrapper.find( '#privacy-settings-accordion-block-1 button.privacy-text-copy' ).trigger( 'click' );
	await settle();
	expect( [
		wrapper.record.written.map( ( entry ) => entry[ 'text/plain' ] ),
		wrapper.find( '#privacy-settings-accordion-block-1 span.success' ).classes( 'visible' ),
		wrapper.record.spoken,
	] ).toEqual( [ [ 'Comments\nWhen visitors leave comments we collect the data shown.' ], true, [ 'The suggested policy text has been copied to your clipboard.' ] ] );
} );

test( 'Copy: Copied! hides after its 3 seconds', async () => {
	const wrapper = await mountGuide();
	await wrapper.find( '#privacy-settings-accordion-block-1 button.privacy-text-copy' ).trigger( 'click' );
	await settle();
	const delays = [ ...wrapper.record.timers.pending.values() ].map( ( timer ) => timer.ms );
	wrapper.record.timers.run();
	await settle();
	expect( [ delays, wrapper.find( '#privacy-settings-accordion-block-1 span.success' ).classes( 'visible' ) ] ).toEqual( [ [ 3000 ], false ] );
} );

test( 'Copy: a second copy restarts the 3 seconds, with one timer', async () => {
	const wrapper = await mountGuide();
	const button = wrapper.find( '#privacy-settings-accordion-block-1 button.privacy-text-copy' );
	await button.trigger( 'click' );
	await settle();
	await button.trigger( 'click' );
	await settle();
	expect( [ wrapper.record.timers.pending.size, wrapper.record.written.length, wrapper.find( '#privacy-settings-accordion-block-1 span.success' ).classes( 'visible' ) ] ).toEqual( [ 1, 2, true ] );
} );

test( 'Copy: a copy that fails shows and says nothing', async () => {
	const record = host();
	record.provide.clipboard = null;
	const wrapper = await mountGuide( guideData(), record );
	await wrapper.find( '#privacy-settings-accordion-block-1 button.privacy-text-copy' ).trigger( 'click' );
	await settle();
	expect( [ wrapper.find( '#privacy-settings-accordion-block-1 span.success' ).classes( 'visible' ), record.spoken ] ).toEqual( [ false, [] ] );
} );

test( 'a failed read says so, and shows no guide', async () => {
	const wrapper = await mountGuide( { failed: true } );
	expect( [ wrapper.find( '.wp-admin-privacy-policy-guide-failed' ).text(), wrapper.find( '.privacy-settings-body' ).exists() ] ).toEqual( [ 'The Privacy Policy Guide could not be loaded.', false ] );
} );
