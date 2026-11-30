/** @jest-environment jsdom */
// A widget of a sidebar (W5, W7, W11, W12, W15): wp_widget_control()'s chrome with its classes and
// hidden fields, the form through LegacyHtml with its scripts, the title badge, opening and
// closing, Save with its answer (the fresh form, "Saved", widget-updated), Delete (a single widget
// shown again among the available ones), an old-style widget's note and no Save, a widget with no
// form, a form with an error opening on load, and the failed answers.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { apiError, availableOf, loadContracts, mountWidgets, recordJQuery, settle, shownIn, sidebar, sidebarWidget, widgetOf, widgetsData } from './data.mjs';

beforeEach( async () => {
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
} );
afterEach( () => {
	delete window.jQuery;
	delete window.__ran;
	delete window.__fixtureForm;
	jest.restoreAllMocks();
	resetContracts();
} );

const withWidgets = ( widgets, over = {} ) => widgetsData( { sidebars: [ widgetsData().sidebars[ 0 ], sidebar( 'sidebar-1', { name: 'Footer', open: true, widgets } ) ], ...over } );

test( 'chrome: the classic ids, classes and hidden fields', async () => {
	const wrapper = await mountWidgets();
	const widget = widgetOf( wrapper, 'text-2' );
	const hidden = ( name ) => widget.find( '.widget-inside > form > input[type="hidden"][name="' + name + '"]' ).element.value;
	expect( [
		widget.attributes( 'id' ),
		widget.classes(),
		widget.find( '.widget-top .widget-title-action button.widget-action.hide-if-no-js' ).attributes( 'aria-expanded' ),
		widget.find( '.widget-action .screen-reader-text.edit' ).text(),
		widget.find( '.widget-action .screen-reader-text.add' ).text(),
		widget.find( 'a.widget-control-edit.hide-if-js' ).attributes( 'href' ),
		widget.find( '.widget-title h3' ).text(),
		widget.find( '.widget-title h3 .in-widget-title' ).text(),
		widget.find( '.widget-inside' ).element.style.display,
		widget.find( '.widget-inside > form > .widget-content input[name="widget-text[2][title]"]' ).exists(),
		[ 'widget-id', 'id_base', 'widget-width', 'widget-height', 'widget_number', 'multi_number', 'add_new' ].map( hidden ),
		widget.find( '.widget-control-actions .alignleft button.widget-control-remove' ).text(),
		widget.find( '.widget-control-close-wrapper button.widget-control-close' ).text(),
		widget.find( '.alignright input.widget-control-save' ).attributes( 'id' ),
		widget.find( '.alignright input.widget-control-save' ).attributes( 'class' ),
		widget.find( '.alignright input.widget-control-save' ).element.value,
		widget.find( '.widget-description' ).text(),
	] ).toEqual( [
		'widget-5_text-2',
		[ 'widget' ],
		'false',
		'Edit widget: Text',
		'Add widget: Text',
		'/wp-admin/widgets.php?editwidget=text-2&sidebar=sidebar-1&key=1',
		'Text: Hello',
		': Hello',
		'none',
		true,
		[ 'text-2', 'text', '400', '350', '2', '', '' ],
		'Delete',
		'Done',
		'widget-text-2-savewidget',
		'button button-primary widget-control-save right',
		'Save',
		'The text widget.',
	] );
} );

test( 'toggle: the top opens it, the first opening labels Save "Saved" and disables it; Done closes it and focuses the toggle', async () => {
	const wrapper = await mountWidgets();
	const widget = widgetOf( wrapper, 'search-2' );
	await widget.find( '.widget-top' ).trigger( 'click' );
	const save = widget.find( '.widget-control-save' );
	const opened = [ widget.classes( 'open' ), widget.find( '.widget-action' ).attributes( 'aria-expanded' ), widget.find( '.widget-inside' ).element.style.display, save.element.value, save.element.disabled ];
	await widget.find( '.widget-control-close' ).trigger( 'click' );
	expect( [ opened, widget.classes( 'open' ), widget.find( '.widget-inside' ).element.style.display, document.activeElement === widget.find( '.widget-action' ).element ] ).toEqual( [
		[ true, 'true', 'block', 'Saved', true ],
		false,
		'none',
		true,
	] );
} );

test( 'save: the form\'s fields posted; the answer\'s form replaces the content, the badge follows, "Saved", widget-updated after its scripts', async () => {
	const seen = recordJQuery();
	api.respondWith( async () => ( { widget: { ...sidebarWidget( 'search', 2 ), title: 'Find', formHtml: '<p class="fresh"><input id="widget-search-2-title" name="widget-search[2][title]" value="Find"></p><script>window.__fixtureForm = ( window.__fixtureForm || 0 ) + 1;</script>' } } ) );
	const wrapper = await mountWidgets();
	const widget = widgetOf( wrapper, 'search-2' );
	await widget.find( '.widget-top' ).trigger( 'click' );
	const input = widget.find( 'input[name="widget-search[2][title]"]' );
	input.element.value = 'Find';
	await input.trigger( 'input' );
	const dirty = [ widget.classes( 'widget-dirty' ), widget.find( '.widget-control-save' ).element.value, widget.find( '.widget-control-save' ).element.disabled ];
	await widget.find( '.widget-control-save' ).trigger( 'click' );
	await settle();
	expect( [
		dirty,
		api.calls.map( ( call ) => [ call.method, call.route, call.payload ] ),
		widget.find( '.widget-content p.fresh' ).exists(),
		window.__fixtureForm,
		widget.find( '.in-widget-title' ).text(),
		widget.find( '.widget-control-save' ).element.value,
		widget.find( '.widget-control-save' ).element.disabled,
		widget.classes( 'widget-dirty' ),
		seen,
	] ).toEqual( [
		[ true, 'Save', false ],
		[ [ 'POST', 'wp-admin/v1/widgets/search-2', { fields: [
			[ 'widget-search[2][title]', 'Find' ],
			[ 'widget-id', 'search-2' ],
			[ 'id_base', 'search' ],
			[ 'widget-width', '250' ],
			[ 'widget-height', '200' ],
			[ 'widget_number', '2' ],
			[ 'multi_number', '' ],
			[ 'add_new', '' ],
		] } ] ],
		true,
		1,
		': Find',
		'Saved',
		true,
		false,
		[ [ 'widget-updated', [ 'widget-4_search-2' ] ] ],
	] );
} );

test( 'save: Enter in a field saves; an invalid form is not posted', async () => {
	api.respondWith( async () => ( { widget: sidebarWidget( 'search', 2 ) } ) );
	const wrapper = await mountWidgets( withWidgets( [ sidebarWidget( 'search', 2, { formHtml: '<input id="widget-search-2-title" name="widget-search[2][title]" value="">' } ), sidebarWidget( 'search', 5, { formHtml: '<input name="widget-search[5][title]" required value="">' } ) ] ) );
	await widgetOf( wrapper, 'search-2' ).find( 'form' ).trigger( 'submit' );
	await settle();
	await widgetOf( wrapper, 'search-5' ).find( '.widget-control-save' ).trigger( 'click' );
	await settle();
	expect( api.calls.map( ( call ) => call.route ) ).toEqual( [ 'wp-admin/v1/widgets/search-2' ] );
} );

test( 'save: a failed answer is said, the form and its edits stay', async () => {
	api.respondWith( async () => {
		throw apiError( 'An error has occurred. Please reload the page and try again.', 400, 'widget_not_saved' );
	} );
	const wrapper = await mountWidgets();
	const widget = widgetOf( wrapper, 'search-2' );
	await widget.find( '.widget-top' ).trigger( 'click' );
	const input = widget.find( 'input[name="widget-search[2][title]"]' );
	input.element.value = 'Kept';
	await input.trigger( 'input' );
	await widget.find( '.widget-control-save' ).trigger( 'click' );
	await settle();
	expect( [ wrapper.record.notices.map( ( notice ) => notice.message ), widget.find( 'input[name="widget-search[2][title]"]' ).element.value, widget.classes( 'widget-dirty' ), widget.find( '.widget-control-save' ).element.disabled ] ).toEqual( [
		[ 'An error has occurred. Please reload the page and try again.' ],
		'Kept',
		true,
		false,
	] );
} );

test( 'delete: DELETE with its sidebar, the widget goes', async () => {
	api.respondWith( async () => ( { deleted: 'search-2', available: null } ) );
	const wrapper = await mountWidgets();
	await widgetOf( wrapper, 'search-2' ).find( '.widget-top' ).trigger( 'click' );
	await widgetOf( wrapper, 'search-2' ).find( '.widget-control-remove' ).trigger( 'click' );
	await settle();
	expect( [ api.calls.map( ( call ) => [ call.method, call.route ] ), shownIn( wrapper, 'sidebar-1' ) ] ).toEqual( [ [ [ 'DELETE', 'wp-admin/v1/widgets/search-2?sidebar=sidebar-1' ] ], [ 'text-2' ] ] );
} );

test( 'delete: a single widget shows again among the available ones', async () => {
	const single = { idBase: 'fixture_single', id: 'fixture_single', name: 'Fixture single', description: 'Old-style.', multi: false, number: null, hidden: true, formHtml: null, noForm: true, width: null, height: null, error: false, savable: false };
	api.respondWith( async () => ( { deleted: 'fixture_single', available: { id: 'fixture_single', hidden: false } } ) );
	const wrapper = await mountWidgets( withWidgets( [ { id: 'fixture_single', idBase: 'fixture_single', number: null, name: 'Fixture single', title: '', description: 'Old-style.', formHtml: null, noForm: true, width: null, height: null, error: false, savable: false } ], { available: [ ...widgetsData().available, single ] } ) );
	const hiddenBefore = availableOf( wrapper, 'fixture_single' ).element.style.display;
	await widgetOf( wrapper, 'fixture_single' ).find( '.widget-control-remove' ).trigger( 'click' );
	await settle();
	expect( [ hiddenBefore, availableOf( wrapper, 'fixture_single' ).element.style.display, shownIn( wrapper, 'sidebar-1' ) ] ).toEqual( [ 'none', '', [] ] );
} );

test( 'delete: a failed answer is said, the widget stays', async () => {
	api.respondWith( async () => {
		throw apiError( '', 0, 'admin_upstream_unreachable' );
	} );
	const wrapper = await mountWidgets();
	await widgetOf( wrapper, 'search-2' ).find( '.widget-control-remove' ).trigger( 'click' );
	await settle();
	expect( [ wrapper.record.notices.map( ( notice ) => notice.message ), shownIn( wrapper, 'sidebar-1' ) ] ).toEqual( [ [ 'WordPress cannot be reached right now. Please try again in a moment.' ], [ 'search-2', 'text-2' ] ] );
} );

test( 'plugin form: its script runs; names and descriptions stay text', async () => {
	const form = '<p class="fixture-form"><input id="widget-fixture-2-title" name="widget-fixture[2][title]" value="Fixture"></p><script>window.__fixtureForm = ( window.__fixtureForm || 0 ) + 1;</script>';
	const wrapper = await mountWidgets( withWidgets( [ sidebarWidget( 'fixture', 2, { name: '<em>Fixture</em>', title: 'Fixture', description: '<img src=x onerror="window.__ran=1">Described', formHtml: form } ) ] ) );
	await settle();
	const widget = widgetOf( wrapper, 'fixture-2' );
	expect( [ widget.find( '.fixture-form' ).exists(), window.__fixtureForm, widget.find( '.widget-title h3' ).text(), widget.find( '.widget-description' ).text(), widget.find( '.widget-description img' ).exists(), window.__ran ] ).toEqual( [ true, 1, '<em>Fixture</em>: Fixture', 'Described', false, undefined ] );
} );

test( 'unsavable: an old-style widget shows its form with the note and no Save', async () => {
	const wrapper = await mountWidgets( withWidgets( [ { id: 'fixture_old', idBase: 'fixture_old', number: null, name: 'Old style', title: '', description: 'Old.', formHtml: '<p><input name="fixture_old_title" value=""></p>', noForm: false, width: null, height: null, error: false, savable: false } ] ) );
	const widget = widgetOf( wrapper, 'fixture_old' );
	expect( [ widget.find( '.wp-admin-plugin-note' ).text(), widget.find( '.widget-control-save' ).exists(), widget.find( 'input[name="fixture_old_title"]' ).exists(), widget.find( '.widget-control-remove' ).exists(), widget.find( 'input.widget_number' ).element.value ] ).toEqual( [
		'This screen does not save the fields plugins add to this form.',
		false,
		true,
		true,
		'',
	] );
} );

test( 'no form: "There are no options for this widget." and the noform class', async () => {
	const wrapper = await mountWidgets( withWidgets( [ sidebarWidget( 'calendar', 2, { formHtml: null, noForm: true } ), sidebarWidget( 'archives', 2, { formHtml: '', noForm: true } ) ] ) );
	expect( [
		widgetOf( wrapper, 'calendar-2' ).find( '.widget-content p' ).text(),
		widgetOf( wrapper, 'calendar-2' ).find( '.alignright' ).classes( 'widget-control-noform' ),
		widgetOf( wrapper, 'archives-2' ).find( '.alignright' ).classes( 'widget-control-noform' ),
	] ).toEqual( [ 'There are no options for this widget.', true, true ] );
} );

test( 'a form with p.widget-error opens on load', async () => {
	const wrapper = await mountWidgets( withWidgets( [ sidebarWidget( 'search', 2, { formHtml: '<p class="widget-error">Broken.</p>' } ), sidebarWidget( 'search', 3 ) ] ) );
	await settle();
	expect( [ widgetOf( wrapper, 'search-2' ).classes( 'open' ), widgetOf( wrapper, 'search-2' ).find( '.widget-action' ).attributes( 'aria-expanded' ), widgetOf( wrapper, 'search-3' ).classes( 'open' ) ] ).toEqual( [ true, 'true', false ] );
} );

test( 'a wide widget takes the room it needs when opened in a narrow sidebar', async () => {
	const wrapper = await mountWidgets();
	const widget = widgetOf( wrapper, 'text-2' );
	Object.defineProperty( widget.element.parentElement, 'clientWidth', { configurable: true, value: 300 } );
	await widget.find( '.widget-top' ).trigger( 'click' );
	const opened = widget.element.style.marginLeft;
	await widget.find( '.widget-top' ).trigger( 'click' );
	expect( [ opened, widget.element.style.marginLeft ] ).toEqual( [ '-130px', '' ] );
} );

test( 'unsavable: Enter in an old-style widget\'s form posts nothing', async () => {
	const wrapper = await mountWidgets( withWidgets( [ { id: 'fixture_old', idBase: 'fixture_old', number: null, name: 'Old style', title: '', description: 'Old.', formHtml: '<p><input name="fixture_old_title" value=""></p>', noForm: false, width: null, height: null, error: false, savable: false } ] ) );
	await widgetOf( wrapper, 'fixture_old' ).find( 'form' ).trigger( 'submit' );
	await settle();
	expect( api.calls ).toEqual( [] );
} );

test( 'save: the answer\'s form fills the same .widget-content (core widget scripts keep it), also when it is the same form; widget-updated each time', async () => {
	const seen = recordJQuery();
	const fresh = '<p class="fresh"><input id="widget-search-2-title" name="widget-search[2][title]" value="Find"></p>';
	api.respondWith( async () => ( { widget: { ...sidebarWidget( 'search', 2 ), title: 'Find', formHtml: fresh } } ) );
	const wrapper = await mountWidgets();
	const widget = widgetOf( wrapper, 'search-2' );
	await widget.find( '.widget-top' ).trigger( 'click' );
	const content = widget.find( '.widget-content' ).element;
	// A script of the form held on to the content and added to it, as the Text widget's control does.
	const kept = document.createElement( 'span' );
	kept.className = 'held-by-a-script';
	content.before( kept );
	const save = async ( value ) => {
		const input = widget.find( 'input[name="widget-search[2][title]"]' );
		input.element.value = value;
		await input.trigger( 'input' );
		await widget.find( '.widget-control-save' ).trigger( 'click' );
		await settle();
	};
	await save( 'Find' );
	await save( 'Find' );
	expect( [
		widget.find( '.widget-content' ).element === content,
		content.isConnected,
		content.querySelector( 'p.fresh input' )?.value,
		widget.find( '.held-by-a-script' ).exists(),
		seen.filter( ( [ type ] ) => type === 'widget-updated' ).length,
		api.calls.length,
	] ).toEqual( [ true, true, 'Find', true, 2, 2 ] );
} );

test( 'core widget scripts: the first opening of a widget starts their controls, as their document-ready code does for the widgets already shown; a control left from the widget\'s element before a move goes first', async () => {
	const started = [];
	const jQuery = ( target ) => ( { target, trigger: () => {}, triggerHandler: () => {} } );
	jQuery.Event = function Event( type ) {
		this.type = type;
	};
	window.jQuery = jQuery;
	const detached = document.createElement( 'div' );
	const scripts = {
		textWidgets: { widgetControls: { 'text-2': { syncContainer: [ detached ] } }, handleWidgetAdded: ( event, widget ) => started.push( [ 'text', event.type, widget.target.getAttribute( 'data-widget-id' ), 'text-2' in scripts.textWidgets.widgetControls ] ) },
		customHtmlWidgets: { widgetControls: {}, handleWidgetAdded: ( event, widget ) => started.push( [ 'html', event.type, widget.target.getAttribute( 'data-widget-id' ) ] ) },
	};
	window.wp = scripts;
	try {
		const wrapper = await mountWidgets();
		const widget = widgetOf( wrapper, 'text-2' );
		await widget.find( '.widget-top' ).trigger( 'click' );
		await widget.find( '.widget-top' ).trigger( 'click' );
		await widget.find( '.widget-top' ).trigger( 'click' );
		await availableOf( wrapper, 'search' ).find( '.widget-top' ).trigger( 'click' );
		expect( started ).toEqual( [ [ 'text', 'widget-added', 'text-2', false ], [ 'html', 'widget-added', 'text-2' ] ] );
	} finally {
		delete window.wp;
	}
} );

test( 'core widget scripts: a widget opened before the screen\'s scripts are in starts their controls once they are', async () => {
	const { SCREEN_ASSETS } = await import( '../../../site/kit/LegacyHtml.js' );
	let ready = null;
	const assets = new Promise( ( resolve ) => {
		ready = resolve;
	} );
	const started = [];
	const jQuery = ( target ) => ( { target, trigger: () => {}, triggerHandler: () => {} } );
	jQuery.Event = function Event( type ) {
		this.type = type;
	};
	window.jQuery = jQuery;
	try {
		const wrapper = await mountWidgets( undefined, undefined, { [ SCREEN_ASSETS ]: { ready: () => assets } } );
		await widgetOf( wrapper, 'text-2' ).find( '.widget-top' ).trigger( 'click' );
		await settle();
		const before = [ ...started ];
		window.wp = { textWidgets: { widgetControls: {}, handleWidgetAdded: ( event, widget ) => started.push( widget.target.getAttribute( 'data-widget-id' ) ) } };
		ready();
		await settle();
		expect( [ before, started ] ).toEqual( [ [], [ 'text-2' ] ] );
	} finally {
		delete window.wp;
	}
} );

test( 'save: the Save click\'s own listeners run first (a core widget script syncs its fields there), then the form is posted', async () => {
	api.respondWith( async () => ( { widget: { ...sidebarWidget( 'search', 2 ), title: 'Synced' } } ) );
	const wrapper = await mountWidgets();
	const widget = widgetOf( wrapper, 'search-2' );
	await widget.find( '.widget-top' ).trigger( 'click' );
	const input = widget.find( 'input[name="widget-search[2][title]"]' );
	input.element.value = 'Typed';
	await input.trigger( 'input' );
	// As text.js binds on [name=savewidget]: it writes the editor's content into the form on click.
	widget.find( '.widget-control-save' ).element.addEventListener( 'click', () => {
		input.element.value = 'Synced';
	} );
	await widget.find( '.widget-control-save' ).trigger( 'click' );
	await settle();
	expect( api.calls.map( ( call ) => call.payload.fields.find( ( [ name ] ) => name === 'widget-search[2][title]' ) ) ).toEqual( [ [ 'widget-search[2][title]', 'Synced' ] ] );
} );

test( 'dirty: a change a script triggers through jQuery (the Text widget\'s editor syncing its fields) marks the widget, as widgets.js hears it', async () => {
	const bound = [];
	const jQuery = ( target ) => ( {
		target,
		on: ( events, handler ) => bound.push( [ target, events, handler ] ),
		off: () => {},
		trigger: () => {},
		triggerHandler: () => {},
	} );
	jQuery.Event = function Event( type ) {
		this.type = type;
	};
	window.jQuery = jQuery;
	const wrapper = await mountWidgets();
	await settle();
	const widget = widgetOf( wrapper, 'text-2' );
	await widget.find( '.widget-top' ).trigger( 'click' );
	const before = [ widget.classes( 'widget-dirty' ), widget.find( '.widget-control-save' ).element.disabled ];
	// jQuery's trigger( 'change' ) on a sync field calls the jQuery handlers of its ancestors only.
	const sync = widget.find( 'input[name="widget-text[2][title]"]' ).element;
	for ( const [ target, events, handler ] of bound ) {
		if ( target?.contains?.( sync ) && / ?change\b/.test( events ) ) {
			handler( { type: 'change', target: sync } );
		}
	}
	await settle();
	expect( [ before, widget.classes( 'widget-dirty' ), widget.find( '.widget-control-save' ).element.disabled ] ).toEqual( [ [ false, true ], true, false ] );
} );

test( 'core widget scripts: their controls start once the screen\'s footer (the editor settings, the templates) has run', async () => {
	const seen = [];
	const jQuery = ( target ) => ( { target, trigger: () => {}, triggerHandler: () => {}, on: () => {}, off: () => {} } );
	jQuery.Event = function Event( type ) {
		this.type = type;
	};
	window.jQuery = jQuery;
	window.wp = { textWidgets: { widgetControls: {}, handleWidgetAdded: () => seen.push( window.__footerRan ?? 0 ) } };
	const { SCREEN_ASSETS } = await import( '../../../site/kit/LegacyHtml.js' );
	let ready = null;
	const assets = new Promise( ( resolve ) => {
		ready = resolve;
	} );
	try {
		const mounted = await mountWidgets( widgetsData( { footerHtml: '<script>window.__footerRan = 1;</script>' } ), undefined, { [ SCREEN_ASSETS ]: { ready: () => assets } } );
		await widgetOf( mounted, 'text-2' ).find( '.widget-top' ).trigger( 'click' );
		ready();
		await settle();
		expect( seen ).toEqual( [ 1 ] );
	} finally {
		delete window.wp;
		delete window.__footerRan;
	}
} );

test( 'core widget scripts: the first opening takes their own first-click start off the widget, so that the page starts them after the footer', async () => {
	const offs = [];
	const jQuery = ( target ) => ( { target, trigger: () => {}, triggerHandler: () => {}, on: () => {}, off: ( events ) => offs.push( [ target?.getAttribute?.( 'data-widget-id' ) ?? null, events ] ) } );
	jQuery.Event = function Event( type ) {
		this.type = type;
	};
	window.jQuery = jQuery;
	const wrapper = await mountWidgets();
	const widget = widgetOf( wrapper, 'text-2' );
	await widget.find( '.widget-top' ).trigger( 'click' );
	await widget.find( '.widget-top' ).trigger( 'click' );
	// At the click, and again just before the page starts them.
	expect( offs.filter( ( [ , events ] ) => events === 'click.toggle-widget-expanded' ) ).toEqual( [ [ 'text-2', 'click.toggle-widget-expanded' ], [ 'text-2', 'click.toggle-widget-expanded' ] ] );
} );

test( 'reload: the page\'s data read again in place (same IDs) fills each widget with its new form', async () => {
	const { h, shallowRef } = await import( 'vue' );
	const { mountPart } = await import( '../../helpers/mount.mjs' );
	const { default: Contracted } = await import( '../../../site/runtime/Contracted.js' );
	const { host } = await import( './data.mjs' );
	const record = host();
	const data = shallowRef( widgetsData() );
	const wrapper = mountPart( { render: () => h( Contracted, { id: 'core/widgets', data: data.value, page: { path: 'widgets.php', title: 'Widgets' } } ) }, { provide: record.provide, attachTo: document.body } );
	await settle();
	const fresh = widgetsData();
	const footer = fresh.sidebars.find( ( entry ) => entry.id === 'sidebar-1' );
	footer.widgets = footer.widgets.map( ( widget ) => ( widget.id === 'text-2' ? { ...widget, formHtml: '<p class="reloaded">Read again</p>' } : widget ) );
	data.value = fresh;
	await settle();
	expect( widgetOf( wrapper, 'text-2' ).find( '.widget-content p.reloaded' ).exists() ).toBe( true );
	wrapper.unmount();
} );

test( 'fill: a widget deleted while its form waits for the screen\'s scripts runs nothing of its form', async () => {
	const { SCREEN_ASSETS } = await import( '../../../site/kit/LegacyHtml.js' );
	let ready = null;
	const assets = new Promise( ( resolve ) => {
		ready = resolve;
	} );
	api.respondWith( async () => ( { deleted: true, available: null } ) );
	const data = withWidgets( [ sidebarWidget( 'search', 2, { formHtml: '<p>Form</p><script>window.__ran = 1;</script>' } ) ] );
	const wrapper = await mountWidgets( data, undefined, { [ SCREEN_ASSETS ]: { ready: () => assets } } );
	const { FILLED_EVENT } = await import( '../../../site/kit/LegacyHtml.js' );
	const widget = widgetOf( wrapper, 'search-2' );
	const content = widget.find( '.widget-content' ).element;
	const fills = [];
	content.addEventListener( FILLED_EVENT, () => fills.push( 'filled' ) );
	await widget.find( '.widget-top' ).trigger( 'click' );
	await widget.find( '.widget-control-remove' ).trigger( 'click' );
	await settle();
	const gone = ! widgetOf( wrapper, 'search-2' ).exists();
	ready();
	await settle();
	expect( [ gone, window.__ran, fills ] ).toEqual( [ true, undefined, [] ] );
} );

test( 'core widget scripts: their own first-click start is taken off again once the screen\'s scripts are in, before the page starts them', async () => {
	const { SCREEN_ASSETS } = await import( '../../../site/kit/LegacyHtml.js' );
	let ready = null;
	const assets = new Promise( ( resolve ) => {
		ready = resolve;
	} );
	const steps = [];
	const jQuery = ( target ) => ( { target, trigger: () => {}, triggerHandler: () => {}, on: () => {}, off: ( events ) => steps.push( 'off ' + events ) } );
	jQuery.Event = function Event( type ) {
		this.type = type;
	};
	window.jQuery = jQuery;
	try {
		const wrapper = await mountWidgets( undefined, undefined, { [ SCREEN_ASSETS ]: { ready: () => assets } } );
		await widgetOf( wrapper, 'text-2' ).find( '.widget-top' ).trigger( 'click' );
		window.wp = { textWidgets: { widgetControls: {}, handleWidgetAdded: () => steps.push( 'start' ) } };
		steps.push( 'ready' );
		ready();
		await settle();
		expect( steps.filter( ( step ) => step !== 'off .wpAdminWidgets' ) ).toEqual( [ 'off click.toggle-widget-expanded', 'ready', 'off click.toggle-widget-expanded', 'start' ] );
	} finally {
		delete window.wp;
	}
} );

test( 'save: a visual editor text.js owns is blurred on Save, so its debounced change after the answer leaves the widget saved', async () => {
	const jQuery = ( target ) => ( {
		on: () => {},
		off: () => {},
		trigger: ( type ) => target?.dispatchEvent?.( new Event( type, { bubbles: true } ) ),
		triggerHandler: () => {},
	} );
	jQuery.Event = function Event( type ) {
		this.type = type;
	};
	window.jQuery = jQuery;
	const wrapper = await mountWidgets();
	const widget = widgetOf( wrapper, 'text-2' );
	await widget.find( '.widget-top' ).trigger( 'click' );
	const fields = document.createElement( 'div' );
	fields.className = 'text-widget-fields';
	fields.innerHTML = '<textarea id="el1_text" class="text" name=""></textarea>';
	widget.find( '.widget-content' ).element.before( fields );
	const textarea = fields.querySelector( 'textarea' );
	// text.js's own state for its editor: triggerChangeIfDirty() and the NodeChange debounce.
	let editorDirty = true;
	let needsTrigger = true;
	let previous = textarea.value;
	const triggerChangeIfDirty = () => {
		if ( editorDirty ) {
			textarea.value = 'Typed in the editor';
			editorDirty = false;
		}
		if ( needsTrigger && previous !== textarea.value ) {
			jQuery( textarea ).trigger( 'change' );
			needsTrigger = false;
			previous = textarea.value;
		}
	};
	const editor = {
		id: 'el1_text',
		getElement: () => textarea,
		isDirty: () => editorDirty,
		isHidden: () => false,
		save: () => {
			textarea.value = 'Typed in the editor';
			editorDirty = false;
		},
		fire: ( type ) => {
			if ( type === 'blur' ) {
				triggerChangeIfDirty();
			}
		},
	};
	window.tinymce = { editors: [ editor ] };
	window.wp = { textWidgets: { widgetControls: { 'text-2': { editor } } } };
	try {
		api.respondWith( async () => ( { widget: { ...sidebarWidget( 'text', 2 ) } } ) );
		const save = widget.find( '.widget-control-save' );
		save.element.disabled = false;
		await save.trigger( 'click' );
		await settle();
		const afterAnswer = widget.classes( 'widget-dirty' );
		// The NodeChange debounce fires after the answer.
		triggerChangeIfDirty();
		await settle();
		expect( [ textarea.value, afterAnswer, widget.classes( 'widget-dirty' ), api.calls.length ] ).toEqual( [ 'Typed in the editor', false, false, 1 ] );
	} finally {
		delete window.tinymce;
		delete window.wp;
	}
} );

test( 'save: a visual editor text.js does not own is still written into its field and changed on Save', async () => {
	const triggered = [];
	const jQuery = ( target ) => ( {
		on: () => {},
		off: () => {},
		trigger: ( type ) => triggered.push( [ target?.id, type ] ),
		triggerHandler: () => {},
	} );
	jQuery.Event = function Event( type ) {
		this.type = type;
	};
	window.jQuery = jQuery;
	const wrapper = await mountWidgets();
	const widget = widgetOf( wrapper, 'text-2' );
	await widget.find( '.widget-top' ).trigger( 'click' );
	const fields = document.createElement( 'div' );
	fields.innerHTML = '<textarea id="plugin_editor" name=""></textarea>';
	widget.find( '.widget-content' ).element.before( fields );
	const textarea = fields.querySelector( 'textarea' );
	const fired = [];
	const editor = { id: 'plugin_editor', getElement: () => textarea, isDirty: () => true, isHidden: () => false, save: () => {
		textarea.value = 'Plugin text';
	}, fire: ( type ) => fired.push( type ) };
	window.tinymce = { editors: [ editor ] };
	window.wp = { textWidgets: { widgetControls: { 'text-2': { editor: { other: true } } } } };
	try {
		api.respondWith( async () => ( { widget: { ...sidebarWidget( 'text', 2 ) } } ) );
		const save = widget.find( '.widget-control-save' );
		save.element.disabled = false;
		await save.trigger( 'click' );
		await settle();
		expect( [ textarea.value, triggered.filter( ( [ , type ] ) => type === 'change' ), fired ] ).toEqual( [ 'Plugin text', [ [ 'plugin_editor', 'change' ] ], [] ] );
	} finally {
		delete window.tinymce;
		delete window.wp;
	}
} );
