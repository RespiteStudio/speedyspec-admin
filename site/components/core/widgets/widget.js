import { computed, inject, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import InlineMarkup from '../../../kit/InlineMarkup.js';
import LegacyHtml, { FILLED_EVENT, SCREEN_ASSETS } from '../../../kit/LegacyHtml.js';
import { adminHref } from '../dashboard-parts/links.js';
import PluginNote from '../list-table-parts/plugin-note.js';
import { __ } from '../../../runtime/text.js';

/*
 * A widget (`div.widget`), as wp_widget_control() prints it and widgets.js runs it: the top with
 * the toggle (its "Edit widget: %s" and "Add widget: %s" texts), the no-JS edit link and the
 * title (the name and the title badge, `: <title>`); the inside, a form with `.widget-content`
 * (the control's output, kit/LegacyHtml with its scripts, or "There are no options for this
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
 *   the screen's scripts have loaded.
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
	components: { InlineMarkup, LegacyHtml, PluginNote },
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
				// Once the screen's scripts are in: a widget may be opened before they load.
				Promise.resolve( screenAssets?.ready?.() ).catch( () => {} ).then( () => startCoreWidgetControls( root.value ) );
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

		onMounted( async () => {
			root.value?.addEventListener?.( FILLED_EVENT, onFilled );
			// A widget without a control has no fill: it is announced once it is in the document.
			if ( ! props.template && typeof entry.formHtml !== 'string' && typeof entry.announce === 'string' ) {
				await nextTick();
				const type = entry.announce;
				entry.announce = null;
				triggerWidgetEvent( type, root.value );
			}
		} );
		onBeforeUnmount( () => root.value?.removeEventListener?.( FILLED_EVENT, onFilled ) );

		const style = computed( () => {
			if ( props.lifted || ( props.template && props.entry.hidden === true ) ) {
				return { display: 'none' };
			}
			return props.entry.open ? margin.value : null;
		} );

		return {
			root, form, toggleButton, contentHtml, title, badge, saved, saveText, say, idFormat, widgetNumber, multiNumber, addNew, size, editHref, style,
			toggle, close, edited, save: () => emit( 'save', form.value ),
		};
	},
	template: `
		<div ref="root" :id="entry.domId" :class="[ 'widget', { open: entry.open && ! template, 'widget-dirty': entry.dirty && ! template, 'widget-in-question': inQuestion } ]" :style="style" :data-widget-id="entry.id">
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

			<div class="widget-inside" :style="{ display: entry.open && ! template ? 'block' : 'none' }" @input="edited" @change="edited">
				<form ref="form" method="post" @submit.prevent="save">
					<LegacyHtml v-if="typeof entry.formHtml === 'string'" class="widget-content" :html="contentHtml" />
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
							<input v-if="entry.savable !== false" type="submit" name="savewidget" :id="'widget-' + idFormat + '-savewidget'" class="button button-primary widget-control-save right" :value="saveText" :disabled="saved" @click.prevent="save" />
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
