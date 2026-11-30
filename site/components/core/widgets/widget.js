import { computed, inject, nextTick, onBeforeUnmount, onMounted, ref, toRaw, watch } from 'vue';
import InlineMarkup from '../../../kit/InlineMarkup.js';
import { FILLED_EVENT, SCREEN_ASSETS, activate } from '../../../kit/LegacyHtml.js';
import { adminHref } from '../dashboard-parts/links.js';
import PluginNote from '../list-table-parts/plugin-note.js';
import { __ } from '../../../runtime/text.js';

/*
 * A widget (`div.widget`), as wp_widget_control() prints it and widgets.js runs it: the top with
 * the toggle (its "Edit widget: %s" and "Add widget: %s" texts), the no-JS edit link and the
 * title (the name and the title badge, `: <title>`); the inside, a form with `.widget-content`
 * (the control's output with its scripts, filled as kit/LegacyHtml fills, or "There are no options for this
 * widget."), the seven hidden fields plugins read (`widget-id`, `id_base`, `widget-width`,
 * `widget-height`, `widget_number`, `multi_number`, `add_new`) and Delete, Done and Save; and the
 * description (InlineMarkup). A widget this screen does not save (an old-style one) shows the
 * plugin fields' note and no Save. Everything else shown is text.
 *
 * In a sidebar (widgets.js):
 *
 * - The top opens and closes the inside; a wide widget takes the room it needs (`widget-width`
 *   over 250). The first opening disables Save and labels it "Saved", until a field is edited:
 *   then the widget is `widget-dirty` and the page is told (`dirty`).
 * - Save (or Enter in a field) asks the page to save the form (`save`, with the form); Delete to
 *   delete the widget (`remove`); Done closes it and puts the focus back on the toggle.
 * - After each fill of the content (its scripts have run), `widget-added` or `widget-updated` is
 *   triggered through jQuery with the widget, when the page asked for it (`entry.announce`).
 *   A widget whose form holds `p.widget-error` opens with its first fill.
 * - The first opening starts the core widget scripts' controls (startCoreWidgetControls()), once
 *   the screen's scripts have loaded and the page's footer has run.
 *
 * The page opens a widget by counting up `entry.openRequest`.
 *
 * Among the available widgets (`template`), the top asks the page for the chooser (`choose`).
 * The entry is the page's: this part edits its open and dirty state in place.
 */

/** Triggers a document event through jQuery with the widget, as widgets.js does, when jQuery is loaded. */
export function triggerWidgetEvent( type, element ) {
	const jQuery = globalThis.jQuery;
	const doc = globalThis.document;
	if ( typeof jQuery !== 'function' || ! doc || ! element ) {
		return;
	}
	jQuery( doc ).trigger( type, [ jQuery( element ) ] );
}

const WIDE = 250;

/*
 * The nodes of each widget's form that are not the page's own: `.widget-content` (the control's
 * output) and what scripts put beside it (the Text, Custom HTML and media widgets' fields), per
 * entry and not reactive. A widget moved to another sidebar is a new element: these nodes go
 * with it, as jQuery UI's sortable moves the widget's node, so that its unsaved edits, its core
 * controls and what plugins bound inside its form stay. Each entry's record: `content` (the
 * element), `html` (what fills it), `nodes` (set aside while no element holds them), `ticket`.
 */
const kept = new WeakMap();

// The core widget scripts whose controls start when a widget is first opened (text.js,
// custom-html.js, media.js: `wp.textWidgets`, `wp.customHtmlWidgets`, `wp.mediaWidgets`).
const CORE_WIDGET_SCRIPTS = [ 'textWidgets', 'customHtmlWidgets', 'mediaWidgets' ];

/**
 * Starts the core widget scripts' controls for a widget of a sidebar, as their document-ready
 * code does on the first click of each widget already shown (`click.toggle-widget-expanded`):
 * that code runs once, when the screen's scripts load, and finds only the widgets rendered by
 * then, so the page asks again on each widget's first opening. Each script skips a widget whose
 * control it already has; a control whose content left the document belongs to the widget's
 * element before a move to another sidebar, and goes first, so that the new element gets its own.
 */
export function startCoreWidgetControls( element ) {
	const jQuery = globalThis.jQuery;
	const wp = globalThis.wp;
	if ( typeof jQuery !== 'function' || typeof jQuery.Event !== 'function' || ! wp || ! element ) {
		return;
	}
	const id = element.querySelector?.( ':scope > .widget-inside > form > .widget-id' )?.value ?? '';
	for ( const name of CORE_WIDGET_SCRIPTS ) {
		const script = wp[ name ];
		if ( typeof script?.handleWidgetAdded !== 'function' ) {
			continue;
		}
		const controls = script.widgetControls;
		const held = id && controls && typeof controls === 'object' ? controls[ id ] : null;
		const content = held?.syncContainer?.[ 0 ] ?? null;
		if ( held && content && ! content.isConnected ) {
			delete controls[ id ];
		}
		script.handleWidgetAdded( new jQuery.Event( 'widget-added' ), jQuery( element ) );
	}
}

export default {
	name: 'WidgetsWidget',
	components: { InlineMarkup, PluginNote },
	props: {
		entry: { type: Object, required: true },
		labels: { type: Object, required: true },
		template: { type: Boolean, default: false }, // Among the available widgets.
		sidebar: { type: String, default: null },
		index: { type: Number, default: 0 },
		inQuestion: { type: Boolean, default: false }, // The chooser is open for it.
		lifted: { type: Boolean, default: false }, // Being dragged.
	},
	emits: [ 'choose', 'save', 'remove', 'dirty' ],
	setup( props, { emit } ) {
		const entry = props.entry;
		const root = ref( null );
		const form = ref( null );
		const toggleButton = ref( null );
		const margin = ref( null );
		let filled = 0;
		let started = false; // The core widget scripts were asked to start this element's controls.
		// The screen's scripts (the core widget scripts among them), loaded by the page host.
		const screenAssets = inject( SCREEN_ASSETS, null );
		// The page's footer (the editor settings, the templates), which the core widget scripts read.
		const footer = inject( 'wpAdminWidgetsFooter', null );

		const title = computed( () => String( props.entry.name ?? '' ) );
		const badge = computed( () => ( typeof props.entry.title === 'string' && props.entry.title !== '' ? ': ' + props.entry.title : '' ) );
		const saved = computed( () => props.entry.initialized === true && props.entry.dirty !== true );
		const saveText = computed( () => ( saved.value ? __( 'Saved', 'default' ) : props.labels.save ?? '' ) );
		const say = ( text ) => String( text ?? '%s' ).replace( '%s', () => title.value );

		const idFormat = computed( () => String( props.entry.id ?? '' ) );
		// A template's `widget_number` is left empty, where wp_widget_control() prints the number of
		// the registered instance it was drawn from ("covered, differs"); a widget of a sidebar has its own.
		const widgetNumber = computed( () => ( Number.isInteger( props.entry.number ) && ! props.template ? String( props.entry.number ) : '' ) );
		const multiNumber = computed( () => ( props.template && props.entry.multi ? String( props.entry.number ?? '' ) : String( props.entry.multiNumber ?? '' ) ) );
		const addNew = computed( () => ( props.template ? ( props.entry.multi ? 'multi' : 'single' ) : String( props.entry.addNew ?? '' ) ) );
		const size = ( value ) => ( Number.isInteger( value ) ? String( value ) : '' );
		/*
		 * The form, filled into the same `.widget-content` each time, as widgets.js replaces its
		 * content (`.html( r )`): the core widget scripts keep that element (the Text, Custom HTML
		 * and media controls sync their fields into it). A save's answer counts up `entry.fills`;
		 * a comment that names the fill makes the same form fill again, so that its scripts run
		 * and `widget-updated` follows each save, as classic.
		 */
		const inside = ref( null );
		const contentEnd = ref( null ); // Where the kept nodes end: the page's own fields follow.
		const contentHtml = computed( () => String( props.entry.formHtml ?? '' ) + ( props.entry.fills > 0 ? '<!--wp-admin-widget-fill-' + props.entry.fills + '-->' : '' ) );

		const editHref = computed( () => {
			const query = new URLSearchParams( { editwidget: idFormat.value } );
			if ( props.template ) {
				query.set( 'addnew', '1' );
				if ( props.entry.multi ) {
					query.set( 'num', String( props.entry.number ?? '' ) );
					query.set( 'base', String( props.entry.idBase ?? '' ) );
				}
			} else {
				query.set( 'sidebar', props.sidebar ?? '' );
				query.set( 'key', String( props.index ) );
			}
			return adminHref( 'widgets.php?' + query.toString() );
		} );

		/** Where a wide widget's margin goes (widgets.js's click handler), or null. */
		function wideMargin() {
			const width = Number( props.entry.width );
			const element = root.value;
			const parent = element?.parentElement;
			if ( ! ( width > WIDE ) || ! parent || ! element.closest( '.widgets-sortables' ) ) {
				return null;
			}
			const room = parent.clientWidth;
			if ( ! ( width + 30 > room ) ) {
				return null;
			}
			const rtl = Boolean( globalThis.isRtl );
			const right = Boolean( element.closest( '.widget-liquid-right' ) );
			return { [ right !== rtl ? 'marginLeft' : 'marginRight' ]: room - ( width + 30 ) + 'px' };
		}

		function toggle() {
			if ( props.template ) {
				emit( 'choose' );
				return;
			}
			entry.initialized = true;
			if ( ! started ) {
				started = true;
				// Their own first-click start (bound on document ready) would run before the page's
				// footer has: the page starts them itself, below. This click reaches it after this handler.
				const offFirstClick = () => {
					const jQuery = globalThis.jQuery;
					if ( typeof jQuery === 'function' && root.value ) {
						jQuery( root.value )?.off?.( 'click.toggle-widget-expanded' );
					}
				};
				offFirstClick();
				// Once the screen's scripts are in: a widget may be opened before they load, and their
				// document-ready code binds its first-click start then, so it is taken off again.
				Promise.resolve( screenAssets?.ready?.() ).catch( () => {} )
					.then( () => footer?.ready?.() ).catch( () => {} )
					.then( () => {
						offFirstClick();
						startCoreWidgetControls( root.value );
					} );
			}
			if ( entry.open ) {
				entry.open = false;
				margin.value = null;
			} else {
				margin.value = wideMargin();
				entry.open = true;
			}
		}

		function close() {
			entry.open = false;
			margin.value = null;
			toggleButton.value?.focus?.();
		}

		function edited() {
			if ( props.template || entry.initialized !== true ) {
				return;
			}
			entry.dirty = true;
			emit( 'dirty' );
		}

		function onFilled() {
			const element = root.value;
			if ( ! element || props.template ) {
				return;
			}
			filled++;
			if ( filled === 1 && ! entry.open && element.querySelector( 'p.widget-error' ) ) {
				toggle();
			}
			if ( typeof entry.announce === 'string' ) {
				const type = entry.announce;
				entry.announce = null;
				triggerWidgetEvent( type, element );
			}
		}

		// The page opens a widget it added, or one it reveals, as classic clicks its top.
		watch( () => props.entry.openRequest, () => {
			if ( ! entry.open ) {
				toggle();
			}
		}, { flush: 'post' } );

		/*
		 * Fills the content as kit/LegacyHtml does: the HTML set, then, once the screen's assets
		 * are in, its scripts run and the fill is announced (`FILLED_EVENT`, which onFilled() hears).
		 */
		async function fill( record, html ) {
			const mine = ++record.ticket;
			record.html = html;
			record.content.innerHTML = html;
			await Promise.resolve( screenAssets?.ready?.() ).catch( () => {} );
			// Nothing runs for a widget deleted, or a page left, meanwhile (a move puts it back at once).
			if ( mine === record.ticket && record.content.isConnected ) {
				await activate( record.content );
			}
		}

		// Puts the entry's kept nodes in this element's form, or makes and fills its content.
		function attachContent() {
			const end = contentEnd.value;
			const holder = form.value;
			if ( ! end || ! holder || typeof entry.formHtml !== 'string' ) {
				return;
			}
			const key = toRaw( props.entry );
			let record = kept.get( key );
			if ( record ) {
				for ( const node of record.nodes ) {
					holder.insertBefore( node, end );
				}
				record.nodes = [];
				keepCustomHtmlSave( record );
				if ( record.html !== contentHtml.value ) {
					fill( record, contentHtml.value );
				}
				return;
			}
			const content = globalThis.document.createElement( 'div' );
			content.className = 'widget-content wp-admin-legacy-html';
			holder.insertBefore( content, end );
			record = { content, html: null, nodes: [], ticket: 0 };
			kept.set( key, record );
			fill( record, contentHtml.value );
		}

		/*
		 * custom-html.js marks the Save button it found at start-up and blocks it on lint errors:
		 * after a move, the new button takes the mark, and the widget's control is pointed at it.
		 */
		function keepCustomHtmlSave( record ) {
			const save = root.value?.querySelector?.( '.widget-control-save' );
			if ( ! save || ! record.content.parentNode?.querySelector?.( ':scope > .custom-html-widget-fields' ) ) {
				return;
			}
			save.classList.add( 'custom-html-widget-save-button' );
			const jQuery = globalThis.jQuery;
			const control = globalThis.wp?.customHtmlWidgets?.widgetControls?.[ idFormat.value ];
			if ( control && typeof jQuery === 'function' ) {
				control.saveButton = jQuery( save );
			}
			// The lint errors the control holds block the new button, as its onUpdateErrorNotice() does.
			const errors = Array.isArray( control?.currentErrorAnnotations ) ? control.currentErrorAnnotations.length : 0;
			save.classList.toggle( 'validation-blocked', errors > 0 );
			save.classList.toggle( 'disabled', errors > 0 );
		}

		/*
		 * Writes the visual editors inside the form into their fields, as text.js's listener on the
		 * Save button it found at start-up does (triggerChangeIfDirty()); a moved widget's new Save
		 * button has no such listener.
		 *
		 * The editor text.js owns is blurred instead: its own blur listener runs
		 * triggerChangeIfDirty(), which also resets text.js's state, so its NodeChange debounce
		 * firing after the answer finds nothing to change.
		 */
		function syncEditors() {
			const holder = form.value;
			const editors = globalThis.tinymce?.editors;
			const list = Array.isArray( editors ) ? editors : Object.values( editors ?? {} );
			const jQuery = globalThis.jQuery;
			const owned = globalThis.wp?.textWidgets?.widgetControls?.[ idFormat.value ]?.editor ?? null;
			for ( const editor of list ) {
				const element = editor?.getElement?.();
				if ( ! element || ! holder?.contains?.( element ) ) {
					continue;
				}
				if ( owned !== null && editor === owned && typeof editor.fire === 'function' ) {
					editor.fire( 'blur' );
					continue;
				}
				if ( ! editor.isDirty?.() || editor.isHidden?.() ) {
					continue;
				}
				editor.save?.();
				if ( typeof jQuery === 'function' ) {
					jQuery( element ).trigger?.( 'change' );
				}
			}
		}

		// Sets the kept nodes aside when the element goes (a move re-creates it).
		function detachContent() {
			const end = contentEnd.value;
			const holder = form.value;
			const record = kept.get( toRaw( props.entry ) );
			if ( ! end || ! holder || ! record ) {
				return;
			}
			const nodes = [];
			for ( let node = holder.firstChild; node && node !== end; node = node.nextSibling ) {
				nodes.push( node );
			}
			for ( const node of nodes ) {
				node.remove();
			}
			record.nodes = nodes;
		}

		watch( contentHtml, ( html ) => {
			const record = kept.get( toRaw( props.entry ) );
			if ( record && record.html !== html && record.content.isConnected ) {
				fill( record, html );
			}
		} );
		watch( contentEnd, ( end, old ) => {
			if ( end && ! old ) {
				attachContent();
			}
		}, { flush: 'post' } );

		// The Save button's own click listeners run first (text.js syncs its editor there), as
		// widgets.js handles the click delegated from the sidebars.
		function onClick( event ) {
			if ( props.template || ! event.target?.closest?.( '.widget-control-save' ) ) {
				return;
			}
			event.preventDefault();
			syncEditors();
			emit( 'save', form.value );
		}

		/*
		 * The core widget scripts trigger `change` on their sync fields through jQuery, which
		 * reaches only jQuery's handlers (widgets.js listens with jQuery): once the screen's
		 * scripts are in, the inside listens through jQuery too.
		 */
		let unbindJQuery = () => {};
		function bindJQuery() {
			const jQuery = globalThis.jQuery;
			const element = inside.value;
			if ( props.template || typeof jQuery !== 'function' || ! element ) {
				return;
			}
			const found = jQuery( element );
			if ( typeof found?.on !== 'function' ) {
				return;
			}
			found.on( 'input.wpAdminWidgets change.wpAdminWidgets', edited );
			unbindJQuery = () => found.off?.( '.wpAdminWidgets' );
		}

		onMounted( async () => {
			root.value?.addEventListener?.( FILLED_EVENT, onFilled );
			attachContent();
			Promise.resolve( screenAssets?.ready?.() ).catch( () => {} ).then( () => {
				if ( root.value ) {
					bindJQuery();
				}
			} );
			// A widget without a control has no fill: it is announced once it is in the document.
			if ( ! props.template && typeof entry.formHtml !== 'string' && typeof entry.announce === 'string' ) {
				await nextTick();
				const type = entry.announce;
				entry.announce = null;
				triggerWidgetEvent( type, root.value );
			}
		} );
		onBeforeUnmount( () => {
			root.value?.removeEventListener?.( FILLED_EVENT, onFilled );
			unbindJQuery();
			detachContent();
		} );

		const style = computed( () => {
			if ( props.lifted || ( props.template && props.entry.hidden === true ) ) {
				return { display: 'none' };
			}
			return props.entry.open ? margin.value : null;
		} );

		return {
			root, form, inside, toggleButton, contentEnd, onClick, title, badge, saved, saveText, say, idFormat, widgetNumber, multiNumber, addNew, size, editHref, style,
			toggle, close, edited, save: () => emit( 'save', form.value ),
		};
	},
	template: `
		<div ref="root" @click="onClick" :id="entry.domId" :class="[ 'widget', { open: entry.open && ! template, 'widget-dirty': entry.dirty && ! template, 'widget-in-question': inQuestion } ]" :style="style" :data-widget-id="entry.id">
			<div class="widget-top" @click="toggle">
				<div class="widget-title-action">
					<button ref="toggleButton" type="button" class="widget-action hide-if-no-js" :aria-expanded="( template ? inQuestion : entry.open ) ? 'true' : 'false'">
						<span class="screen-reader-text edit">{{ say( labels.editWidget ) }}</span>
						<span class="screen-reader-text add">{{ say( labels.addWidget ) }}</span>
						<span class="toggle-indicator" aria-hidden="true"></span>
					</button>
					<a class="widget-control-edit hide-if-js" :href="editHref">
						<span class="edit">{{ labels.edit }}</span>
						<span class="add">{{ labels.add }}</span>
						<span class="screen-reader-text">{{ title }}</span>
					</a>
				</div>
				<div class="widget-title"><h3>{{ title }}<span class="in-widget-title">{{ badge }}</span></h3></div>
			</div>

			<div ref="inside" class="widget-inside" :style="{ display: entry.open && ! template ? 'block' : 'none' }" @input="edited" @change="edited">
				<form ref="form" method="post" @submit.prevent="save">
					<span v-if="typeof entry.formHtml === 'string'" ref="contentEnd" class="wp-admin-widget-content-end" hidden></span>
					<div v-else class="widget-content"><p>{{ labels.noOptions }}</p></div>
					<PluginNote v-if="entry.savable === false && typeof entry.formHtml === 'string' && ! entry.noForm" />
					<input type="hidden" name="widget-id" class="widget-id" :value="idFormat" />
					<input type="hidden" name="id_base" class="id_base" :value="entry.idBase" />
					<input type="hidden" name="widget-width" class="widget-width" :value="size( entry.width )" />
					<input type="hidden" name="widget-height" class="widget-height" :value="size( entry.height )" />
					<input type="hidden" name="widget_number" class="widget_number" :value="widgetNumber" />
					<input type="hidden" name="multi_number" class="multi_number" :value="multiNumber" />
					<input type="hidden" name="add_new" class="add_new" :value="addNew" />

					<div class="widget-control-actions">
						<div class="alignleft">
							<button type="button" class="button-link button-link-delete widget-control-remove" @click="$emit( 'remove' )">{{ labels.delete }}</button>
							<span class="widget-control-close-wrapper">
								| <button type="button" class="button-link widget-control-close" @click="close">{{ labels.done }}</button>
							</span>
						</div>
						<div :class="[ 'alignright', { 'widget-control-noform': entry.noForm } ]">
							<input v-if="entry.savable !== false" type="submit" name="savewidget" :id="'widget-' + idFormat + '-savewidget'" class="button button-primary widget-control-save right" :value="saveText" :disabled="saved" />
							<span :class="[ 'spinner', { 'is-active': entry.busy === true } ]"></span>
						</div>
					</div>
				</form>
			</div>

			<div class="widget-description"><InlineMarkup :html="entry.description ?? ''" /></div>
			<slot />
		</div>
	`,
};
