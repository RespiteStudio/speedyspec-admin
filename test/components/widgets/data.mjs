// What wp_admin_get_widgets_page() and the Widgets routes answer (wp-includes/admin/widgets-page.php,
// class-wp-rest-admin-widgets-controller.php), built for the Widgets page's component tests, and the
// page mounted the way the router mounts it. A test passes what differs.
import { h } from 'vue';
import { mountPart } from '../../helpers/mount.mjs';
import { settle } from '../../helpers/settle.mjs';
import { fillContracts } from '../../helpers/contracts-table.mjs';
import Contracted from '../../../site/runtime/Contracted.js';
import { SCREEN_ASSETS } from '../../../site/kit/LegacyHtml.js';
import { noticeElementId } from '../../../site/runtime/notices.js';

export { settle };

/** _wp_admin_widgets_labels(), as WordPress sends it in English. */
export const LABELS = {
	availableWidgets: 'Available Widgets',
	deactivate: 'Deactivate',
	availableDescription: 'To activate a widget drag it to a sidebar or click on it. To deactivate a widget and delete its settings, drag it back.',
	addTo: 'Add to: %s',
	editWidget: 'Edit widget: %s',
	addWidget: 'Add widget: %s',
	edit: 'Edit',
	add: 'Add',
	noOptions: 'There are no options for this widget.',
	delete: 'Delete',
	done: 'Done',
	save: 'Save',
	cancel: 'Cancel',
	addWidgetButton: 'Add Widget',
};

/** A Text widget's form, as WP_Widget_Text::form() prints it for `number` (`__i__` for a template). */
export const textForm = ( number, title = '' ) => `<input id="widget-text-${ number }-title" name="widget-text[${ number }][title]" class="title sync-input" type="hidden" value="${ title }">\n<textarea id="widget-text-${ number }-text" name="widget-text[${ number }][text]" class="text sync-input" hidden></textarea>\n<input id="widget-text-${ number }-filter" name="widget-text[${ number }][filter]" class="filter sync-input" type="hidden" value="on">`;

/** A Search widget's form. */
export const searchForm = ( number, title = '' ) => `<p><label for="widget-search-${ number }-title">Title:</label> <input class="widefat" id="widget-search-${ number }-title" name="widget-search[${ number }][title]" type="text" value="${ title }" /></p>`;

/** An available widget. */
export const availableWidget = ( idBase, over = {} ) => ( {
	idBase,
	id: idBase + '-__i__',
	name: idBase.charAt( 0 ).toUpperCase() + idBase.slice( 1 ),
	description: 'The ' + idBase + ' widget.',
	multi: true,
	number: 3,
	hidden: false,
	formHtml: idBase === 'text' ? textForm( '__i__' ) : searchForm( '__i__' ),
	noForm: false,
	width: idBase === 'text' ? 400 : 250,
	height: idBase === 'text' ? 350 : 200,
	error: false,
	savable: true,
	...over,
} );

/** A widget of a sidebar. */
export const sidebarWidget = ( idBase, number, over = {} ) => ( {
	id: idBase + '-' + number,
	idBase,
	number,
	name: idBase.charAt( 0 ).toUpperCase() + idBase.slice( 1 ),
	title: '',
	description: 'The ' + idBase + ' widget.',
	formHtml: idBase === 'text' ? textForm( number, over.title ?? '' ) : searchForm( number, over.title ?? '' ),
	noForm: false,
	width: idBase === 'text' ? 400 : 250,
	height: idBase === 'text' ? 350 : 200,
	error: false,
	savable: true,
	...over,
} );

/** A sidebar. */
export const sidebar = ( id, over = {} ) => ( {
	id,
	name: id === 'wp_inactive_widgets' ? 'Inactive Widgets' : 'Sidebar ' + id,
	description: id === 'wp_inactive_widgets' ? 'Drag widgets here to remove them from the sidebar but keep their settings.' : '',
	classes: id === 'wp_inactive_widgets' ? [ 'widgets-holder-wrap', 'inactive-sidebar' ] : [ 'widgets-holder-wrap' ],
	column: id === 'wp_inactive_widgets' ? null : 1,
	open: id === 'wp_inactive_widgets',
	kind: id === 'wp_inactive_widgets' ? 'inactive' : 'theme',
	widgets: [],
	...over,
} );

/** The page as WordPress sends it on Twenty Twenty-One with classic widgets: one theme sidebar. */
export const widgetsData = ( over = {} ) => ( {
	title: 'Widgets',
	error: null,
	bodyClasses: [ 'widgets-php' ],
	liveLink: { label: 'Manage with Live Preview', href: 'customize.php?autofocus%5Bpanel%5D=widgets&return=%2Fwp-admin%2Fwidgets.php' },
	accessLink: { on: { label: 'Enable accessibility mode', href: 'widgets.php?widgets-access=on&_wpnonce=abc123' } },
	messages: [],
	available: [
		availableWidget( 'search' ),
		availableWidget( 'text', { number: 4 } ),
	],
	sidebars: [
		sidebar( 'wp_inactive_widgets', { widgets: [ sidebarWidget( 'text', 3, { title: 'Old' } ) ] } ),
		sidebar( 'sidebar-1', { name: 'Footer', description: 'Add widgets here to appear in your <strong>footer</strong>.', open: true, widgets: [ sidebarWidget( 'search', 2 ), sidebarWidget( 'text', 2, { title: 'Hello' } ) ] } ),
	],
	singleSidebar: true,
	clearInactive: { enabled: true, label: 'Clear Inactive Widgets', description: 'This will clear all items from the inactive widgets list. You will not be able to restore any customizations.' },
	adminPageHtml: null,
	sidebarPageHtml: null,
	footerHtml: null,
	labels: LABELS,
	...over,
} );

/** Two theme sidebars and three: the second column from ceil( n / 2 ). */
export const twoSidebarsData = ( over = {} ) => widgetsData( {
	sidebars: [
		...widgetsData().sidebars,
		sidebar( 'sidebar-2', { name: 'Second', column: 1, widgets: [] } ),
		sidebar( 'sidebar-3', { name: 'Third', column: 2, widgets: [ sidebarWidget( 'search', 4 ) ] } ),
	].map( ( entry, index ) => ( entry.id === 'sidebar-1' ? { ...entry, column: 1 } : entry ) ),
	singleSidebar: false,
	...over,
} );

/** An API error, as runtime/api.js throws it. */
export const apiError = ( message, status = 500, code = 'fixture_failure', data = null ) => Object.assign( new Error( message ), { status, code, data } );

export const loadContracts = () => fillContracts( [ 'widgets' ] );

/** A host that records what the page gives it: notices, speech, the leave warning, the frame's titles. */
export function host( location = { origin: 'http://localhost', pathname: '/wp-admin/widgets.php', search: '' } ) {
	const record = { notices: [], spoken: [], titles: [], dirty: [], leave: [] };
	record.provide = {
		notices: {
			add: ( notice ) => {
				record.notices.push( notice );
				const id = 'notice-' + record.notices.length;
				const element = document.createElement( 'div' );
				element.id = noticeElementId( id );
				element.tabIndex = -1;
				document.body.appendChild( element );
				return id;
			},
		},
		speak: ( message, politeness ) => record.spoken.push( politeness ? [ message, politeness ] : message ),
		router: { navigate: async () => true, follow: async () => true, refresh: async () => {} },
		pageState: {
			setDirty: ( value ) => record.dirty.push( value ),
			isDirty: () => record.dirty.at( -1 ) ?? false,
			setLeaveWarning: ( message ) => record.leave.push( message ),
		},
		frameChannel: { setTitle: ( title ) => record.titles.push( title ) },
		pageLocation: location,
		[ SCREEN_ASSETS ]: { ready: () => Promise.resolve() },
	};
	return record;
}

/** Mounts the Widgets page (`core/widgets`) with `data`; `provide` adds to what it injects. */
export async function mountWidgets( data = widgetsData(), record = host(), provide = {} ) {
	const wrapper = mountPart( { render: () => h( Contracted, { id: 'core/widgets', data, page: { path: 'widgets.php', title: 'Widgets' } } ) }, {
		provide: { ...record.provide, ...provide },
		attachTo: document.body,
	} );
	await settle();
	wrapper.record = record;
	return wrapper;
}

/** The widget IDs shown in a sidebar, in order. */
export const shownIn = ( wrapper, id ) => wrapper.findAll( '#' + id + ' > .widget' ).filter( ( widget ) => widget.element.style.display !== 'none' ).map( ( widget ) => widget.attributes( 'data-widget-id' ) );

/** A widget's element, by its widget ID. */
export const widgetOf = ( wrapper, id ) => wrapper.find( '.widgets-sortables .widget[data-widget-id="' + id + '"]' );

/** An available widget's element. */
export const availableOf = ( wrapper, idBase ) => wrapper.find( '#widget-list .widget[data-widget-id^="' + idBase + '"]' );

/** A jQuery stand-in that records the document events triggered: `[ type, [ element ids ] ]`. */
export function recordJQuery() {
	const seen = [];
	window.jQuery = ( target ) => ( {
		target,
		trigger: ( type, args ) => seen.push( [ type, args.map( ( arg ) => arg.target?.id ) ] ),
		triggerHandler: ( type ) => seen.push( [ type, [] ] ),
	} );
	return seen;
}
