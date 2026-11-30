/** @jest-environment jsdom */
// The Add menu items boxes (A1–A5): the accordion (the first visible box open, one open at a
// time, the boxes Screen Options hides), a post type or taxonomy box's tabs from the data and the
// meta-box route (View All with its pages, Search with its 500 ms pause), Select All, Add to Menu
// with its spinner (`POST nav-menus/items`, the answer's items appended, Home and the front page
// first), and the boxes disabled without a menu (wp_nav_menu_disabled_check()).
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { pageLinks } from '../../../site/components/core/nav-menus/meta-box.js';
import { BOXES, LABELS, addNewData, apiError, boxItem, clickSave, editor, item, loadContracts, menusData, mountMenus, pageItem, postTypePanel, settle, shownItems, taxonomyPanel } from './data.mjs';

const ITEMS_ROUTE = 'wp-admin/v1/nav-menus/items';
const BOX_ROUTE = 'wp-admin/v1/nav-menus/meta-box';

beforeEach( async () => {
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
} );
afterEach( () => {
	jest.useRealTimers();
	jest.restoreAllMocks();
	resetContracts();
} );

const withBoxes = ( over = {} ) => menusData( { metaBoxes: BOXES(), ...over } );
const section = ( wrapper, id ) => wrapper.find( 'li.accordion-section#' + id );
const checks = ( wrapper, selector ) => wrapper.findAll( selector + ' input.menu-item-checkbox' );

describe( 'accordion', () => {
	test( 'the boxes in order, the first visible open with aria-expanded; a hidden box is not shown', async () => {
		const wrapper = await mountMenus( withBoxes() );
		const sections = wrapper.findAll( '#side-sortables.accordion-container > ul.outer-border > li.control-section.accordion-section' );
		expect( [
			wrapper.find( '#menu-settings-column form#nav-menu-meta h2' ).text(),
			sections.map( ( li ) => [ li.attributes( 'id' ), li.classes( 'open' ), li.find( 'h3.accordion-section-title.hndle button.accordion-trigger' ).attributes( 'aria-expanded' ), li.find( '.accordion-title' ).text(), li.element.style.display ] ),
			section( wrapper, 'add-post-type-page' ).find( 'button' ).attributes( 'aria-controls' ),
			section( wrapper, 'add-post-type-page' ).find( '.accordion-section-content#add-post-type-page-content > .inside' ).exists(),
		] ).toEqual( [
			'Add menu items',
			[
				[ 'add-post-type-page', true, 'true', 'Pages', '' ],
				[ 'add-post-type-post', false, 'false', 'Posts', '' ],
				[ 'add-custom-links', false, 'false', 'Custom Links', '' ],
				[ 'add-category', false, 'false', 'Categories', '' ],
				[ 'add-post_tag', false, 'false', 'Tags', 'none' ],
			],
			'add-post-type-page-content',
			true,
		] );
	} );

	test( 'a click opens a box and closes the open one; a click on the open one closes it', async () => {
		const wrapper = await mountMenus( withBoxes() );
		await section( wrapper, 'add-category' ).find( 'button.accordion-trigger' ).trigger( 'click' );
		const opened = [ section( wrapper, 'add-category' ).classes( 'open' ), section( wrapper, 'add-post-type-page' ).classes( 'open' ), section( wrapper, 'add-post-type-page' ).find( 'button' ).attributes( 'aria-expanded' ) ];
		await section( wrapper, 'add-category' ).find( 'button.accordion-trigger' ).trigger( 'click' );
		expect( [ opened, section( wrapper, 'add-category' ).classes( 'open' ) ] ).toEqual( [ [ true, false, 'false' ], false ] );
	} );
} );

describe( 'add checked', () => {
	test( 'Pages: the classic markup of the Most Recent panel, its items checkable', async () => {
		const wrapper = await mountMenus( withBoxes() );
		const box = wrapper.find( '#posttype-page.posttypediv' );
		expect( [
			box.findAll( 'ul#posttype-page-tabs.posttype-tabs.add-menu-item-tabs > li' ).map( ( li ) => [ li.find( 'a.nav-tab-link' ).text(), li.classes( 'tabs' ), li.find( 'a' ).attributes( 'data-type' ) ] ),
			box.findAll( '.tabs-panel' ).map( ( panel ) => [ panel.attributes( 'id' ), panel.classes( 'tabs-panel-active' ), panel.attributes( 'aria-label' ) ] ),
			box.findAll( '#pagechecklist-most-recent > li > label.menu-item-title' ).map( ( label ) => label.text() ),
			box.find( '#pagechecklist-most-recent > li:nth-child(2) ul.children > li label' ).text(),
			box.find( '#pagechecklist-most-recent input.menu-item-checkbox.add-to-top' ).attributes( 'name' ),
			box.find( 'p.button-controls[data-items-type="posttype-page"] input.select-all#page-tab' ).exists(),
			box.find( 'input#submit-posttype-page.button.submit-add-to-menu.right' ).element.value,
		] ).toEqual( [
			[ [ 'Most Recent', true, 'tabs-panel-posttype-page-most-recent' ], [ 'View All', false, 'page-all' ], [ 'Search', false, 'tabs-panel-posttype-page-search' ] ],
			[ [ 'tabs-panel-posttype-page-most-recent', true, 'Most Recent' ], [ 'tabs-panel-posttype-page-search', false, 'Search Pages' ], [ 'page-all', false, 'All Pages' ] ],
			[ 'Home', 'About' ],
			'Team',
			'menu-item[-1][menu-item-object-id]',
			true,
			'Add to Menu',
		] );
	} );

	test( 'Add to Menu posts the checked items, shows the spinner, appends the answer and unchecks', async () => {
		let answer;
		api.respondWith( ( method, route ) => ( route === ITEMS_ROUTE ? new Promise( ( resolve ) => {
			answer = resolve;
		} ) : {} ) );
		const wrapper = await mountMenus( withBoxes() );
		const [ , about, team ] = checks( wrapper, '#pagechecklist-most-recent' );
		await about.setValue( true );
		await team.setValue( true );
		await wrapper.find( '#submit-posttype-page' ).trigger( 'click' );
		await settle();
		const during = wrapper.find( '#posttype-page .button-controls .spinner' ).classes( 'is-active' );
		answer( { items: [ pageItem( 51, 2, { pending: true } ), pageItem( 52, 3, { title: 'Team', label: 'Team', pending: true } ) ] } );
		await settle();
		expect( [
			during,
			api.calls.map( ( call ) => [ call.method, call.route, call.payload.menu, call.payload.items.map( ( entry ) => [ entry.objectId, entry.object, entry.type, entry.title ] ) ] ),
			shownItems( wrapper ).map( ( [ id ] ) => id ),
			wrapper.find( '#menu-item-51 .item-type' ).text(),
			wrapper.find( '#posttype-page .button-controls .spinner' ).classes( 'is-active' ),
			checks( wrapper, '#pagechecklist-most-recent' ).map( ( check ) => check.element.checked ),
			wrapper.record.spoken,
		] ).toEqual( [
			true,
			[ [ 'POST', ITEMS_ROUTE, 5, [ [ 2, 'page', 'post_type', 'About' ], [ 3, 'page', 'post_type', 'Team' ] ] ] ],
			[ 11, 12, 13, 14, 51, 52 ],
			'Page',
			false,
			[ false, false, false ],
			[ LABELS.itemAdded ],
		] );
	} );

	test( 'nothing checked posts nothing; a failed add is said and keeps the checks', async () => {
		api.respondWith( async () => {
			throw apiError( 'Fixture failure.' );
		} );
		const wrapper = await mountMenus( withBoxes() );
		await wrapper.find( '#submit-posttype-page' ).trigger( 'click' );
		await settle();
		const none = api.calls.length;
		await checks( wrapper, '#pagechecklist-most-recent' )[ 1 ].setValue( true );
		await wrapper.find( '#submit-posttype-page' ).trigger( 'click' );
		await settle();
		expect( [ none, wrapper.record.notices.map( ( notice ) => notice.message ), shownItems( wrapper ).length, checks( wrapper, '#pagechecklist-most-recent' )[ 1 ].element.checked, wrapper.find( '#posttype-page .spinner' ).classes( 'is-active' ) ] ).toEqual( [ 0, [ 'Fixture failure.' ], 4, true, false ] );
	} );
} );

describe( 'specials', () => {
	test( 'Home (add-to-top) is added first', async () => {
		api.respondWith( async () => ( { items: [ item( 61, { title: 'Home', label: 'Home', pending: true } ) ] } ) );
		const wrapper = await mountMenus( withBoxes() );
		await checks( wrapper, '#pagechecklist-most-recent' )[ 0 ].setValue( true );
		await wrapper.find( '#submit-posttype-page' ).trigger( 'click' );
		await settle();
		expect( [ api.calls[ 0 ].payload.items, shownItems( wrapper ).map( ( [ id ] ) => id ) ] ).toEqual( [
			[ { id: 0, objectId: 0, object: '', parentId: 0, position: 0, type: 'custom', title: 'Home', url: 'http://localhost:8931/', description: '', attrTitle: '', target: '', classes: '', xfn: '' } ],
			[ 61, 11, 12, 13, 14 ],
		] );
	} );

	test( 'a page\'s post states follow its title', async () => {
		const boxes = BOXES();
		boxes[ 0 ].panel.items[ 1 ].postStates = [ 'Front Page', 'Draft' ];
		const wrapper = await mountMenus( withBoxes( { metaBoxes: boxes } ) );
		const label = wrapper.findAll( '#pagechecklist-most-recent > li > label.menu-item-title' )[ 1 ];
		expect( [ label.text(), label.findAll( '.post-state' ).map( ( state ) => state.text() ) ] ).toEqual( [ 'About — Front Page, Draft', [ 'Front Page,', 'Draft' ] ] );
	} );
} );

describe( 'paging', () => {
	test( 'pageLinks: as paginate_links() with one page at each end and two around the current one', () => {
		expect( [ pageLinks( 1, 1 ), pageLinks( 1, 3 ), pageLinks( 6, 10 ) ] ).toEqual( [
			[],
			[ { kind: 'current', page: 1 }, { kind: 'page', page: 2 }, { kind: 'page', page: 3 }, { kind: 'next', page: 2 } ],
			[ { kind: 'prev', page: 5 }, { kind: 'page', page: 1 }, { kind: 'dots' }, { kind: 'page', page: 4 }, { kind: 'page', page: 5 }, { kind: 'current', page: 6 }, { kind: 'page', page: 7 }, { kind: 'page', page: 8 }, { kind: 'dots' }, { kind: 'page', page: 10 }, { kind: 'next', page: 7 } ],
		] );
	} );

	test( 'View All reads the meta-box route; its pages read the next; Select All selects the panel', async () => {
		const all = ( paged ) => postTypePanel( 'post', { current: 'all', items: [ boxItem( -10 - paged, 100 + paged, { object: 'post' } ), boxItem( -20 - paged, 200 + paged, { object: 'post' } ) ], pagination: { current: paged, total: 2 } } );
		api.respondWith( async ( method, route, payload ) => ( route === BOX_ROUTE ? all( payload.paged ) : {} ) );
		const wrapper = await mountMenus( withBoxes() );
		await wrapper.find( '#posttype-post-tabs a[data-type="post-all"]' ).trigger( 'click' );
		await settle();
		const panel = () => wrapper.find( '#post-all' );
		const first = [ panel().classes( 'tabs-panel-active' ), panel().classes( 'tabs-panel-view-all' ), panel().findAll( '.add-menu-item-pagelinks' ).length, panel().find( '.add-menu-item-pagelinks' ).text(), checks( wrapper, '#postchecklist' ).map( ( check ) => check.element.value ) ];
		await panel().find( '.add-menu-item-pagelinks a.next.page-numbers' ).trigger( 'click' );
		await settle();
		await wrapper.find( '#post-tab.select-all' ).setValue( true );
		const selected = checks( wrapper, '#postchecklist' ).map( ( check ) => check.element.checked );
		await checks( wrapper, '#postchecklist' )[ 0 ].setValue( false );
		expect( [
			first,
			api.calls.map( ( call ) => [ call.method, call.route, call.payload ] ),
			checks( wrapper, '#postchecklist' ).map( ( check ) => check.element.value ),
			selected,
			wrapper.find( '#post-tab' ).element.checked,
		] ).toEqual( [
			[ true, true, 2, 'Page 1 Page 2 »', [ '101', '201' ] ],
			[ [ 'GET', BOX_ROUTE, { box: 'add-post-type-post', tab: 'all', paged: 1 } ], [ 'GET', BOX_ROUTE, { box: 'add-post-type-post', tab: 'all', paged: 2 } ] ],
			[ '102', '202' ],
			[ true, true ],
			false,
		] );
	} );

	test( 'Most Recent again shows its items without a read; a tab change unchecks the box', async () => {
		api.respondWith( async () => postTypePanel( 'post', { current: 'all', items: [ boxItem( -30, 300, { object: 'post' } ) ] } ) );
		const wrapper = await mountMenus( withBoxes() );
		await checks( wrapper, '#postchecklist-most-recent' )[ 0 ].setValue( true );
		await wrapper.find( '#posttype-post-tabs a[data-type="post-all"]' ).trigger( 'click' );
		await settle();
		await wrapper.find( '#posttype-post-tabs a[data-type="tabs-panel-posttype-post-most-recent"]' ).trigger( 'click' );
		await settle();
		expect( [ api.calls.length, checks( wrapper, '#postchecklist-most-recent' ).map( ( check ) => [ check.element.value, check.element.checked ] ), wrapper.find( '#tabs-panel-posttype-post-most-recent' ).classes( 'tabs-panel-active' ) ] ).toEqual( [ 1, [ [ '7', false ] ], true ] );
	} );
} );

describe( 'search', () => {
	const type = async ( wrapper, value ) => {
		const input = wrapper.find( '#quick-search-posttype-page' );
		input.element.value = value;
		await input.trigger( 'input' );
	};

	test( 'after the 500 ms pause it reads the route; the results are spoken; one character clears; no match says No results found.', async () => {
		jest.useFakeTimers( { doNotFake: [ 'nextTick', 'queueMicrotask', 'setImmediate' ] } );
		api.respondWith( async ( method, route, payload ) => ( payload.q === 'zz' ? postTypePanel( 'page', { current: 'search', message: 'No results found.' } ) : postTypePanel( 'page', { current: 'search', items: [ boxItem( -40, 40, { title: 'Abacus', label: 'Abacus' } ), boxItem( -41, 41 ) ] } ) ) );
		const wrapper = await mountMenus( withBoxes() );
		await wrapper.find( '#posttype-page-tabs a[data-type="tabs-panel-posttype-page-search"]' ).trigger( 'click' );
		const content = () => wrapper.find( '#add-post-type-page-content' );
		const emptyTab = content().classes( 'has-no-menu-item' );
		await type( wrapper, 'ab' );
		jest.advanceTimersByTime( 499 );
		await settle();
		const early = api.calls.length;
		jest.advanceTimersByTime( 1 );
		await settle();
		const found = [ api.calls.map( ( call ) => call.payload ), wrapper.findAll( '#page-search-checklist label' ).map( ( label ) => label.text() ), wrapper.record.spoken.at( -1 ), content().classes( 'has-no-menu-item' ) ];
		await type( wrapper, 'a' );
		jest.advanceTimersByTime( 500 );
		await settle();
		const cleared = [ wrapper.record.spoken.at( -1 ), wrapper.findAll( '#page-search-checklist li' ).length, api.calls.length ];
		await type( wrapper, 'zz' );
		jest.advanceTimersByTime( 500 );
		await settle();
		expect( [ emptyTab, early, found, cleared, wrapper.find( '#page-search-checklist li p' ).text(), wrapper.record.spoken.at( -1 ), content().classes( 'has-no-menu-item' ) ] ).toEqual( [
			true,
			0,
			[ [ { box: 'add-post-type-page', tab: 'search', q: 'ab' } ], [ 'Abacus', 'Page 41' ], [ '2 Search Results Found', 'assertive' ], false ],
			[ 'Search results cleared', 0, 1 ],
			'No results found.',
			[ 'No results found.', 'assertive' ],
			true,
		] );
	} );

	test( 'the same search again reads nothing', async () => {
		jest.useFakeTimers( { doNotFake: [ 'nextTick', 'queueMicrotask', 'setImmediate' ] } );
		api.respondWith( async () => postTypePanel( 'page', { current: 'search', items: [ boxItem( -40, 40 ) ] } ) );
		const wrapper = await mountMenus( withBoxes() );
		await type( wrapper, 'abc' );
		jest.advanceTimersByTime( 500 );
		await settle();
		await type( wrapper, 'abc' );
		jest.advanceTimersByTime( 500 );
		await settle();
		expect( api.calls.length ).toBe( 1 );
	} );
} );

describe( 'taxonomy', () => {
	test( 'Categories: Most Used from the data, View All read; its markup and Add to Menu', async () => {
		api.respondWith( async ( method, route ) => ( route === BOX_ROUTE ? taxonomyPanel( 'category', { current: 'all', items: [ boxItem( -50, 9, { object: 'category', type: 'taxonomy', title: 'News', label: 'News' } ) ] } ) : { items: [ item( 71, { type: 'taxonomy', object: 'category', typeLabel: 'Category', pending: true } ) ] } ) );
		const wrapper = await mountMenus( withBoxes() );
		const box = wrapper.find( '#taxonomy-category.taxonomydiv' );
		const shape = [
			box.findAll( '#taxonomy-category-tabs.taxonomy-tabs > li a' ).map( ( a ) => [ a.text(), a.attributes( 'data-type' ) ] ),
			box.findAll( '.tabs-panel' ).map( ( panel ) => panel.attributes( 'id' ) ),
			box.findAll( '#categorychecklist-pop label' ).map( ( label ) => label.text() ),
		];
		await box.find( 'a[data-type="tabs-panel-category-all"]' ).trigger( 'click' );
		await settle();
		await checks( wrapper, '#categorychecklist' )[ 0 ].setValue( true );
		await wrapper.find( '#submit-taxonomy-category' ).trigger( 'click' );
		await settle();
		expect( [ shape, api.calls.map( ( call ) => [ call.method, call.route, call.payload.tab ?? call.payload.items.map( ( entry ) => [ entry.objectId, entry.object, entry.type ] ) ] ), shownItems( wrapper ).at( -1 )[ 0 ] ] ).toEqual( [
			[
				[ [ 'Most Used', 'tabs-panel-category-pop' ], [ 'View All', 'tabs-panel-category-all' ], [ 'Search', 'tabs-panel-search-taxonomy-category' ] ],
				[ 'tabs-panel-category-pop', 'tabs-panel-category-all', 'tabs-panel-search-taxonomy-category' ],
				[ 'Uncategorized' ],
			],
			[ [ 'GET', BOX_ROUTE, 'all' ], [ 'POST', ITEMS_ROUTE, [ [ 9, 'category', 'taxonomy' ] ] ] ],
			71,
		] );
	} );

	test( 'a box with nothing to list shows "No items." only', async () => {
		const boxes = BOXES();
		boxes[ 3 ].panel = taxonomyPanel( 'category', { tabs: [], message: 'No items.' } );
		const wrapper = await mountMenus( withBoxes( { metaBoxes: boxes } ) );
		expect( [ wrapper.find( '#add-category-content .inside' ).text(), wrapper.find( '#taxonomy-category' ).exists() ] ).toEqual( [ 'No items.', false ] );
	} );
} );

describe( 'disabled', () => {
	test( 'without a menu the boxes\' inputs are disabled (the add-new screen)', async () => {
		const wrapper = await mountMenus( addNewData( { metaBoxes: BOXES() } ) );
		const inputs = wrapper.findAll( '#menu-settings-column input.menu-item-checkbox, #menu-settings-column .select-all, #menu-settings-column .submit-add-to-menu, #custom-menu-item-url, #quick-search-posttype-page' );
		expect( [ inputs.length > 6, inputs.every( ( input ) => input.element.disabled ), wrapper.find( '#menu-settings-column' ).classes( 'metabox-holder-disabled' ) ] ).toEqual( [ true, true, true ] );
	} );

	test( 'the Screen Options hidden boxes are hidden, and shown again at once', async () => {
		const record = ( await import( './data.mjs' ) ).host();
		const wrapper = await mountMenus( withBoxes(), record );
		await record.options.at( -1 ).onChange( 'add-post_tag', true );
		await settle();
		expect( section( wrapper, 'add-post_tag' ).element.style.display ).toBe( '' );
	} );
} );

describe( 'one location', () => {
	// One registered location and no menu (nav-menu.js init(): `oneThemeLocationNoMenus`).
	const oneLocation = ( over = {} ) => withBoxes( {
		selection: { menuId: 0, addNew: false, oneLocationNoMenus: true, locationsTab: false, recentlyEdited: 0 },
		menus: [],
		manage: null,
		menu: editor( { id: 0, name: 'Menu 1', saveLabel: 'Create Menu', items: [], zeroMenuState: true, settingsHidden: true, footer: null } ),
		...over,
	} );
	const allPages = () => postTypePanel( 'page', { current: 'all', items: [ boxItem( -1, 0, { object: '', type: 'custom', title: 'Home', label: 'Home', url: 'http://localhost:8931/', addToTop: true } ), boxItem( -8, 8, { title: 'Eight', label: 'Eight' } ), boxItem( -9, 9, { title: 'Nine', label: 'Nine' } ) ], pagination: { current: 1, total: 2 } } );

	test( 'on load, every page of View All\'s first page is added through the add route, first with Home; the menu is not changed', async () => {
		api.respondWith( async ( method, route ) => {
			if ( route === BOX_ROUTE ) {
				return allPages();
			}
			return route === ITEMS_ROUTE ? { items: [ item( 71, { title: 'Home', label: 'Home', pending: true } ), pageItem( 72, 8, { title: 'Eight', label: 'Eight', pending: true } ), pageItem( 73, 9, { title: 'Nine', label: 'Nine', pending: true } ) ] } : {};
		} );
		const record = ( await import( './data.mjs' ) ).host();
		const wrapper = await mountMenus( oneLocation(), record );
		await settle();
		expect( [
			api.calls.map( ( call ) => [ call.method, call.route, call.route === ITEMS_ROUTE ? [ call.payload.menu, call.payload.items.map( ( entry ) => [ entry.objectId, entry.type, entry.title ] ) ] : call.payload ] ),
			shownItems( wrapper ).map( ( [ id ] ) => id ),
			checks( wrapper, '#pagechecklist' ).map( ( check ) => check.element.checked ),
			record.spoken,
			record.dirty.includes( true ),
		] ).toEqual( [
			[
				[ 'GET', BOX_ROUTE, { box: 'add-post-type-page', tab: 'all', paged: 1 } ],
				[ 'POST', ITEMS_ROUTE, [ 0, [ [ 0, 'custom', 'Home' ], [ 8, 'post_type', 'Eight' ], [ 9, 'post_type', 'Nine' ] ] ] ],
			],
			[ 71, 72, 73 ],
			[ false, false, false ],
			[ LABELS.itemAdded ],
			false,
		] );
	} );

	test( 'only once, and not without the one-location case', async () => {
		api.respondWith( async ( method, route ) => ( route === BOX_ROUTE ? allPages() : { items: [] } ) );
		const wrapper = await mountMenus( oneLocation() );
		await settle();
		const once = api.calls.length;
		await wrapper.find( '#posttype-page-tabs a[data-type="tabs-panel-posttype-page-most-recent"]' ).trigger( 'click' );
		await settle();
		api.reset();
		await mountMenus( withBoxes() );
		await settle();
		expect( [ once, api.calls ] ).toEqual( [ 2, [] ] );
	} );

	test( 'only once: an Add to Menu click while the on-load read is pending posts nothing more', async () => {
		let answerRead = () => {};
		api.respondWith( ( method, route ) => {
			if ( route === BOX_ROUTE ) {
				return new Promise( ( resolve ) => {
					answerRead = () => resolve( allPages() );
				} );
			}
			return Promise.resolve( { items: [ item( 71, { title: 'Home', label: 'Home', pending: true } ) ] } );
		} );
		const wrapper = await mountMenus( oneLocation() );
		await wrapper.find( '#submit-posttype-page' ).trigger( 'click' );
		await settle();
		const postsWhileReading = api.calls.filter( ( call ) => call.method === 'POST' ).length;
		answerRead();
		await settle();
		const postsAfterRead = api.calls.filter( ( call ) => call.method === 'POST' ).length;
		await settle();
		expect( [ postsWhileReading, postsAfterRead, api.calls.filter( ( call ) => call.method === 'POST' ).length, api.calls.filter( ( call ) => call.method === 'GET' ).length ] ).toEqual( [ 0, 1, 1, 1 ] );
	} );
} );

describe( 'changes', () => {
	// nav-menu.js attachTabsPanelListeners(): every click on a `.submit-add-to-menu` registers a change.
	test( 'each Add to Menu click marks the menu changed, even when nothing is added', async () => {
		const record = ( await import( './data.mjs' ) ).host();
		const wrapper = await mountMenus( withBoxes(), record );
		const before = record.dirty.includes( true );
		await wrapper.find( '#submit-posttype-page' ).trigger( 'click' );
		await settle();
		expect( [ before, api.calls.length, record.dirty.at( -1 ) ] ).toEqual( [ false, 0, true ] );
	} );

	test( 'a failed add also leaves the menu changed', async () => {
		api.respondWith( async () => {
			throw apiError( 'Fixture failure.' );
		} );
		const record = ( await import( './data.mjs' ) ).host();
		const wrapper = await mountMenus( withBoxes(), record );
		await checks( wrapper, '#pagechecklist-most-recent' )[ 1 ].setValue( true );
		await wrapper.find( '#submit-posttype-page' ).trigger( 'click' );
		await settle();
		expect( [ record.notices.map( ( notice ) => notice.message ), record.dirty.at( -1 ) ] ).toEqual( [ [ 'Fixture failure.' ], true ] );
	} );

	test( 'an add answered after a Save\'s answer reset the editor leaves the menu changed', async () => {
		let answerAdd = () => {};
		api.respondWith( ( method, route ) => {
			if ( route === ITEMS_ROUTE ) {
				return new Promise( ( resolve ) => {
					answerAdd = () => resolve( { items: [ pageItem( 72, 8, { title: 'Eight', label: 'Eight', pending: true } ) ] } );
				} );
			}
			return Promise.resolve( { notices: [], page: withBoxes() } );
		} );
		const record = ( await import( './data.mjs' ) ).host();
		const wrapper = await mountMenus( withBoxes(), record );
		await checks( wrapper, '#pagechecklist-most-recent' )[ 1 ].setValue( true );
		await wrapper.find( '#submit-posttype-page' ).trigger( 'click' );
		await settle();
		await clickSave( wrapper );
		await settle();
		const afterSave = record.dirty.at( -1 );
		answerAdd();
		await settle();
		expect( [ afterSave, shownItems( wrapper ).map( ( [ id ] ) => id ).includes( 72 ), record.dirty.at( -1 ) ] ).toEqual( [ false, true, true ] );
	} );

	test( 'an add answered after another menu was opened neither adds its items to that menu nor marks it changed', async () => {
		const { ref, nextTick } = await import( 'vue' );
		let answerAdd = () => {};
		api.respondWith( ( method, route ) => {
			if ( route === ITEMS_ROUTE ) {
				return new Promise( ( resolve ) => {
					answerAdd = () => resolve( { items: [ pageItem( 72, 8, { title: 'Eight', label: 'Eight', pending: true } ) ] } );
				} );
			}
			return Promise.resolve( {} );
		} );
		const data = ref( withBoxes() );
		const record = ( await import( './data.mjs' ) ).host();
		const wrapper = await mountMenus( data, record );
		await checks( wrapper, '#pagechecklist-most-recent' )[ 1 ].setValue( true );
		await wrapper.find( '#submit-posttype-page' ).trigger( 'click' );
		await settle();
		// Another menu is opened (a read) while the add is on its way.
		data.value = withBoxes( { selection: { ...menusData().selection, menuId: 6 }, menu: editor( { id: 6, name: 'Footer links', items: [] } ) } );
		await nextTick();
		await settle();
		const afterSwitch = record.dirty.at( -1 );
		answerAdd();
		await settle();
		expect( [ afterSwitch, record.dirty.at( -1 ), shownItems( wrapper ).map( ( [ id ] ) => id ).includes( 72 ), wrapper.find( '#menu-name' ).element.value ] ).toEqual( [ false, false, false, 'Footer links' ] );
	} );
} );
