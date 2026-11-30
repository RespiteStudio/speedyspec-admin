/** @jest-environment jsdom */
// Available Tools (core/tools) as WordPress's data describes it (wp-admin/tools.php): the cards,
// each `div.card` with its `h2.title` and its sentence (inline markup), what `tool_box` printed
// (plugin output, its scripts run), the frame's title and the body class, and a failed read.
import { afterEach, beforeEach, expect, test } from '@jest/globals';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import contract from '../../../site/contracts/core/tools.js';
import { CONVERTER, loadContracts, mountTools, toolsData } from './data.mjs';

const bodyClass = document.body.className;

beforeEach( async () => {
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
} );
afterEach( () => {
	document.body.className = bodyClass;
	delete window.__ran;
	delete window.__detachedFixtureToolBox;
	resetContracts();
} );

test( 'the contract: a page, two segments, 1.0.0, data and page', () => {
	expect( [ contract.id, contract.version, contract.page, Object.keys( contract.props ), contract.emits ?? [] ] ).toEqual( [ 'core/tools', '1.0.0', true, [ 'data', 'page' ], [] ] );
} );

test( 'page from data: the converter card, the frame title and the body class while shown', async () => {
	const wrapper = await mountTools();
	const card = wrapper.find( '.wp-admin-tools > div.card' );
	expect( [
		card.find( 'h2.title' ).text(),
		card.find( 'p' ).text(),
		card.find( 'p a' ).attributes( 'href' ),
		document.body.classList.contains( 'tools-php' ),
		wrapper.record.titles,
	] ).toEqual( [
		'Categories and Tags Converter',
		'If you want to convert your categories to tags (or vice versa), use the Categories and Tags Converter available from the Import screen.',
		'import.php',
		true,
		[ 'Tools' ],
	] );
} );

test( 'page from data: the body class goes when the page goes', async () => {
	const wrapper = await mountTools();
	wrapper.unmount();
	expect( document.body.classList.contains( 'tools-php' ) ).toBe( false );
} );

test( 'page from data: no cards (an Author, or an Editor without import) shows none', async () => {
	const wrapper = await mountTools( toolsData( { cards: [] } ) );
	expect( wrapper.findAll( '.card' ) ).toHaveLength( 0 );
} );

test( 'page from data: a card\'s sentence is inline markup, its markup running nothing', async () => {
	const wrapper = await mountTools( toolsData( { cards: [ { ...CONVERTER, title: 'Card <img src=x onerror="window.__ran=1">', markup: 'Text <img src=x onerror="window.__ran=1"><script>window.__ran=1</script>' } ] } ) );
	expect( [ wrapper.find( '.card h2.title' ).text(), wrapper.find( '.card img' ).exists(), wrapper.find( '.card script' ).exists(), window.__ran ] ).toEqual( [ 'Card <img src=x onerror="window.__ran=1">', false, false, undefined ] );
} );

test( 'tool box: what tool_box printed shows after the cards, as classic prints it, and its script runs', async () => {
	const wrapper = await mountTools( toolsData( { toolBoxHtml: '<div class="card detached-fixture-tool-box"><h2 class="title">Fixture tool</h2><script>window.__detachedFixtureToolBox = true;</script></div>' } ) );
	const cards = wrapper.findAll( '.wp-admin-tools .card' );
	expect( [ cards.map( ( card ) => card.find( 'h2.title' ).text() ), window.__detachedFixtureToolBox ] ).toEqual( [ [ 'Categories and Tags Converter', 'Fixture tool' ], true ] );
} );

test( 'a failed read says so, and shows no card', async () => {
	const wrapper = await mountTools( { failed: true } );
	expect( [ wrapper.find( '.wp-admin-tools-failed' ).text(), wrapper.findAll( '.card' ).length ] ).toEqual( [ 'The Tools page could not be loaded.', 0 ] );
} );
