/** @jest-environment jsdom */
// The About tab strip's model (about/tabs.js): the five tabs in classic order with their labels,
// the page each one is at in each admin, and the line under each tab's heading.
import { expect, test } from '@jest/globals';
import { TABS, headerText, tabPath } from '../../../site/components/core/about/tabs.js';
import contract from '../../../site/contracts/core/about.js';

const IDS = [ 'about', 'credits', 'freedoms', 'privacy', 'contribute' ];
const FILES = { about: 'about.php', credits: 'credits.php', freedoms: 'freedoms.php', privacy: 'privacy.php', contribute: 'contribute.php' };

test( 'the contract: a page, 1.0.0, data and page, the two content slots, no emits', () => {
	expect( contract.id ).toBe( 'core/about' );
	expect( contract.version ).toBe( '1.0.0' );
	expect( contract.page ).toBe( true );
	expect( Object.keys( contract.props ).sort() ).toEqual( [ 'data', 'page' ] );
	expect( Object.keys( contract.slots ) ).toEqual( [ 'before-content', 'after-content' ] );
	expect( contract.slots[ 'before-content' ].props.data.required ).toBe( true );
	expect( contract.emits ).toEqual( [] );
} );

test( 'the tabs are the five of the classic strip, in its order, with decoded labels', () => {
	expect( TABS.map( ( tab ) => tab.id ) ).toEqual( IDS );
	expect( TABS.map( ( tab ) => tab.label ) ).toEqual( [ 'What’s New', 'Credits', 'Freedoms', 'Privacy', 'Get Involved' ] );
} );

test.each( IDS.flatMap( ( tab ) => [ 'site', 'network', 'user' ].map( ( context ) => [ tab, context ] ) ) )( 'tabPath( %s, %s )', ( tab, context ) => {
	const prefix = context === 'site' ? '' : context + '/';
	expect( tabPath( tab, context ) ).toBe( prefix + FILES[ tab ] );
} );

test( 'tabPath: an unknown admin is the site\'s', () => {
	expect( tabPath( 'privacy', 'elsewhere' ) ).toBe( 'privacy.php' );
} );

test( 'headerText: the line under each heading, none for What\'s New', () => {
	expect( headerText( 'about' ) ).toBeNull();
	expect( headerText( 'credits' ) ).toBe( 'Created by a worldwide team of passionate individuals' );
	expect( headerText( 'freedoms' ) ).toBe( 'WordPress is free and open source software' );
	expect( headerText( 'privacy' ) ).toBe( 'WordPress.org takes privacy and transparency very seriously' );
	expect( headerText( 'contribute' ) ).toBe( 'Be the future of WordPress' );
	expect( headerText( 'nothing' ) ).toBeNull();
} );
