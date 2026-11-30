/** @jest-environment jsdom */
// One section of the guide's accordions (privacy-policy-guide/accordion.js), as privacy-tools.js
// toggles it: an `h4` with its trigger button (`aria-expanded`, `aria-controls`) and the panel,
// hidden until the trigger opens it.
import { expect, test } from '@jest/globals';
import { h } from 'vue';
import { mountPart } from '../../helpers/mount.mjs';
import { settle } from './data.mjs';
import Accordion from '../../../site/components/core/privacy-policy-guide/accordion.js';

function mountSection( props = {} ) {
	return mountPart( { render: () => h( Accordion, { id: 'privacy-settings-accordion-block-1', ...props }, { title: () => h( 'span', { class: 'title' }, 'WordPress' ), default: () => h( 'p', 'The policy.' ) } ) } );
}

test( 'closed at first: the trigger is aria-expanded false and controls the hidden panel', () => {
	const wrapper = mountSection();
	const trigger = wrapper.find( 'h4.privacy-settings-accordion-heading > button.privacy-settings-accordion-trigger' );
	const panel = wrapper.find( '#privacy-settings-accordion-block-1' );
	expect( [ trigger.attributes( 'aria-expanded' ), trigger.attributes( 'aria-controls' ), trigger.attributes( 'type' ), trigger.find( 'span.title' ).text(), trigger.find( 'span.icon' ).exists(), panel.classes(), panel.element.hidden ] ).toEqual( [ 'false', 'privacy-settings-accordion-block-1', 'button', 'WordPress', true, [ 'privacy-settings-accordion-panel' ], true ] );
} );

test( 'a click opens it: aria-expanded true and the panel shown', async () => {
	const wrapper = mountSection();
	await wrapper.find( 'button' ).trigger( 'click' );
	await settle();
	expect( [ wrapper.find( 'button' ).attributes( 'aria-expanded' ), wrapper.find( '#privacy-settings-accordion-block-1' ).element.hidden ] ).toEqual( [ 'true', false ] );
} );

test( 'a second click closes it again', async () => {
	const wrapper = mountSection();
	await wrapper.find( 'button' ).trigger( 'click' );
	await wrapper.find( 'button' ).trigger( 'click' );
	await settle();
	expect( [ wrapper.find( 'button' ).attributes( 'aria-expanded' ), wrapper.find( '#privacy-settings-accordion-block-1' ).element.hidden ] ).toEqual( [ 'false', true ] );
} );

test( 'the panel takes its extra classes (the policies\' privacy-text-box-body)', () => {
	const wrapper = mountSection( { panelClass: 'privacy-text-box-body' } );
	expect( wrapper.find( '#privacy-settings-accordion-block-1' ).classes() ).toEqual( [ 'privacy-settings-accordion-panel', 'privacy-text-box-body' ] );
} );
