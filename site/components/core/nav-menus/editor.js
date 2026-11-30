import { computed, nextTick, reactive, ref } from 'vue';
import { adminHref } from '../dashboard-parts/links.js';
import { canMove, childrenOf, focusLabel, move, moveTargets, orderOptions, parentOf, parentOptions, place, setOrder, setParent } from './tree.js';
import { useItemDrag } from './drag.js';
import { createBody, saveBody, validName } from './save.js';
import { BulkActions, deletionSpeech } from './bulk.js';
import NavMenusItem from './item.js';

/*
 * The menu editor (`form#update-nav-menu`), as nav-menus.php prints it and nav-menu.js runs it:
 * the header with Menu Name and Create Menu or Save Menu; on a menu, the drag text, the bulk bars,
 * wp_get_nav_menu_to_edit()'s instructions and notices and `ul#menu-to-edit` (item.js); on the
 * add-new screen, the name's description; Menu Settings (auto add, the Menu location checkboxes
 * with "(Currently set to: …)"); and the footer with Save Menu and Cancel or Delete Menu.
 *
 * useMenuEditor() holds what the user changes, an imperative shell over the pure tree.js,
 * save.js and bulk.js:
 *
 * - the name, auto add, the locations and the items, set from the page's `menu` (reset());
 * - `dirty` once anything in the form changes or an item is removed
 *   (attachUnsavedChangesListener()'s registerChange()), or an Add to Menu is clicked (the page's
 *   `touch()`; an add itself is no change, as addItemToMenu());
 * - the name check: 500 ms after the name is typed, `form-invalid` when it is empty
 *   (attachMenuEditListeners()); Save with an empty name only marks it;
 * - Remove: `menu-removing-item` triggered (through jQuery, with the item, while it is still in
 *   the list), the item removed and its children moved up one level, "Menu item removed" spoken
 *   (removeMenuItem()); applied on Save;
 * - bulk select and Remove Selected Items (bulk.js), which speaks only its own sentence;
 * - addItems(): the items an add answered (the left column's boxes) appended, or first with
 *   `top`; "Menu item added" spoken and `menu-item-added` triggered with their `li`
 *   (addMenuItemToBottom(), addMenuItemToTop()).
 * - The order (tree.js): moveItem() for the arrow keys on an edit link (RTL swaps left and right;
 *   nothing with one item) and the `.field-move` buttons, each speaking `menus['moved' + Dir]`
 *   (moveMenuItem()); the Menu Parent and Menu Order selects ("Menu parent updated", "Menu order
 *   updated"); a drop of the drag (drag.js). Each keeps the focus where it was and marks the menu
 *   changed; Save sends the new order and parents.
 */

const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const NAME_CHECK_MS = 500;

/** An item of the editor's list, from the data's item. */
export function entryOf( raw ) {
	const depth = Number.isInteger( raw?.depth ) && raw.depth > 0 ? raw.depth : 0;
	return reactive( {
		...raw,
		depth,
		target: raw?.target === '_blank' ? '_blank' : '',
		shown: typeof raw?.label === 'string' ? raw.label : String( raw?.title ?? '' ),
		noTitle: false,
		open: false,
		snapshot: null,
		checked: false,
	} );
}

/** Triggers a document event through jQuery, as nav-menu.js does, when jQuery is loaded. */
function triggerJQuery( type, elements ) {
	const jQuery = globalThis.jQuery;
	const doc = globalThis.document;
	if ( typeof jQuery !== 'function' || ! doc ) {
		return;
	}
	const found = elements.filter( Boolean );
	if ( found.length === 0 ) {
		return;
	}
	jQuery( doc ).trigger( type, [ jQuery( found.length === 1 ? found[ 0 ] : found ) ] );
}

const itemElement = ( id ) => globalThis.document?.getElementById?.( 'menu-item-' + id ) ?? null;

/**
 * The state of the editor.
 *
 * @param {object}   options
 * @param {Function} options.labels The page's labels (a getter).
 * @param {Function} options.speak  What speaks to screen reader users.
 * @return {object} The state and its actions.
 */
export function useMenuEditor( { labels, speak, limits = () => ( {} ) } ) {
	const state = reactive( { name: '', autoAdd: false, locations: null, invalid: false, bulk: false, checkedOrder: [], describedBy: false } );
	const items = ref( [] );
	const dirty = ref( false );
	let nameTimer = null;

	function reset( menu ) {
		globalThis.clearTimeout?.( nameTimer );
		state.name = typeof menu?.name === 'string' ? menu.name : '';
		state.autoAdd = menu?.autoAdd === true;
		state.locations = Array.isArray( menu?.locations ) ? menu.locations.map( ( entry ) => ( { ...entry, checked: entry.checked === true } ) ) : null;
		state.invalid = false;
		state.bulk = false;
		state.checkedOrder = [];
		state.describedBy = false;
		items.value = list( menu?.items ).map( entryOf );
		dirty.value = false;
	}

	const touch = () => {
		dirty.value = true;
	};

	function checkName() {
		globalThis.clearTimeout?.( nameTimer );
		nameTimer = globalThis.setTimeout( () => {
			state.invalid = ! validName( state.name );
		}, NAME_CHECK_MS );
	}

	/** Whether Save may post: an empty name marks the row and stops it (eventOnClickMenuSave()). */
	function mayPost() {
		if ( ! validName( state.name ) ) {
			state.invalid = true;
			return false;
		}
		return true;
	}

	const fields = () => ( { name: state.name, autoAdd: state.autoAdd, locations: state.locations } );
	const body = () => saveBody( fields(), items.value );
	const newBody = ( menu ) => createBody( fields(), items.value, { useLocation: menu?.useLocation ?? null, zeroMenuState: menu?.zeroMenuState === true } );

	/** Removes the item at `index`: its children one level up. */
	function removeIndex( index ) {
		const entry = items.value[ index ];
		if ( ! entry ) {
			return;
		}
		triggerJQuery( 'menu-removing-item', [ itemElement( entry.id ) ] );
		for ( const at of childrenOf( items.value, index ) ) {
			items.value[ at ].depth = Math.max( 0, items.value[ at ].depth - 1 );
		}
		items.value.splice( index, 1 );
		state.checkedOrder = state.checkedOrder.filter( ( id ) => id !== entry.id );
		touch();
	}

	function remove( entry ) {
		removeIndex( items.value.indexOf( entry ) );
		speak( labels().itemRemoved ?? '' );
	}

	function setBulk( on ) {
		state.bulk = on === true;
		if ( ! state.bulk ) {
			for ( const entry of items.value ) {
				entry.checked = false;
			}
			state.checkedOrder = [];
			state.describedBy = false;
		}
	}

	function check( entry, checked ) {
		entry.checked = checked === true;
		state.describedBy = true;
		state.checkedOrder = state.checkedOrder.filter( ( id ) => id !== entry.id );
		if ( entry.checked ) {
			state.checkedOrder = [ ...state.checkedOrder, entry.id ];
		}
	}

	const pending = computed( () => state.checkedOrder.map( ( id ) => items.value.find( ( entry ) => entry.id === id ) ).filter( Boolean ).map( ( entry ) => ( { id: entry.id, name: entry.shown, type: entry.typeLabel } ) ) );

	function removeChecked() {
		const names = pending.value.map( ( entry ) => entry.name );
		if ( names.length === 0 ) {
			return;
		}
		// In the list's order, as the checked boxes are found.
		for ( const entry of items.value.filter( ( candidate ) => candidate.checked ) ) {
			removeIndex( items.value.indexOf( entry ) );
		}
		speak( deletionSpeech( names, labels() ), 'polite' );
		setBulk( false );
	}

	async function addItems( added, { top = false } = {} ) {
		const entries = list( added ).map( entryOf );
		if ( entries.length === 0 ) {
			return;
		}
		// Not a change by itself: the Add to Menu click is (registerChange()); the one-location
		// case's add on load is none.
		items.value = top ? [ ...entries, ...items.value ] : [ ...items.value, ...entries ];
		await nextTick();
		speak( labels().itemAdded ?? '' );
		triggerJQuery( 'menu-item-added', entries.map( ( entry ) => itemElement( entry.id ) ) );
	}

	const parentIdAt = ( index ) => parentOf( items.value, index );

	// The order ------------------------------------------------------------------------------------

	/** The items as tree.js reads them. */
	const flat = () => items.value.map( ( entry ) => ( { id: entry.id, depth: entry.depth, title: entry.title, shown: entry.shown, typeLabel: entry.typeLabel } ) );

	/** Puts the editor's items in the order and at the depths of a tree.js list. */
	function apply( next ) {
		const byId = new Map( items.value.map( ( entry ) => [ entry.id, entry ] ) );
		items.value = next.map( ( shallow ) => {
			const entry = byId.get( shallow.id );
			entry.depth = shallow.depth;
			return entry;
		} );
		touch();
	}

	/** Gives the focus back to the element of `id` once the list is shown again. */
	async function refocus( id ) {
		await nextTick();
		globalThis.document?.getElementById?.( id )?.focus?.();
	}

	const SPOKEN = { up: 'movedUp', down: 'movedDown', left: 'movedLeft', right: 'movedRight', top: 'movedTop' };

	function moveItem( entry, dir, focusId = null ) {
		const index = items.value.indexOf( entry );
		if ( index < 0 || ! SPOKEN[ dir ] ) {
			return;
		}
		apply( move( flat(), index, dir ) );
		refocus( focusId ?? 'edit-' + entry.id );
		speak( labels()[ SPOKEN[ dir ] ] ?? '' );
	}

	const ARROWS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
	const ARROWS_RTL = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'right', ArrowRight: 'left' };

	/** An arrow key on an item's edit link (refreshKeyboardAccessibility()). */
	function onKey( entry, event ) {
		const rtl = globalThis.document?.body?.classList?.contains?.( 'rtl' ) === true;
		const dir = ( rtl ? ARROWS_RTL : ARROWS )[ event?.key ];
		if ( ! dir || items.value.length === 1 ) {
			return;
		}
		event.preventDefault?.();
		moveItem( entry, dir );
	}

	function setItemParent( entry, parentId ) {
		const index = items.value.indexOf( entry );
		if ( index < 0 ) {
			return;
		}
		apply( setParent( flat(), index, parentId ) );
		refocus( 'edit-menu-item-parent-' + entry.id );
		speak( labels().parentUpdated ?? '', 'polite' );
	}

	function setItemOrder( entry, order ) {
		const index = items.value.indexOf( entry );
		if ( index < 0 ) {
			return;
		}
		apply( setOrder( flat(), index, order ) );
		refocus( 'edit-menu-item-order-' + entry.id );
		speak( labels().orderUpdated ?? '', 'polite' );
	}

	/** What an item's settings and edit link show of the order: its moves, the selects' options, the label. */
	function placeOf( index ) {
		const list = flat();
		const moves = canMove( list, index );
		const { outFrom, under } = moveTargets( list, index );
		return {
			moves: { ...moves, outFrom: moves.left ? list[ outFrom ]?.shown ?? '' : null, under: moves.right ? list[ under ]?.shown ?? '' : null },
			parents: parentOptions( list, index, labels() ),
			orders: orderOptions( list, index, labels() ),
			focus: focusLabel( list, index, labels() ),
		};
	}

	const listElement = ref( null );
	const drag = useItemDrag( listElement, () => items.value, {
		limits,
		onDrop: ( { from, to, depth } ) => apply( place( flat(), from, to, depth ) ),
	} ).state;

	return { state, items, dirty, reset, touch, checkName, mayPost, body, newBody, remove, setBulk, check, pending, removeChecked, addItems, parentIdAt, moveItem, onKey, setItemParent, setItemOrder, placeOf, listElement, drag };
}

export default {
	name: 'NavMenusEditor',
	components: { BulkActions, NavMenusItem },
	props: {
		editor: { type: Object, required: true }, // useMenuEditor()'s answer.
		menu: { type: Object, required: true },
		labels: { type: Object, required: true },
		addNew: { type: Boolean, default: false },
		columns: { type: Array, default: () => [] },
		busy: { type: Boolean, default: false },
	},
	emits: [ 'save', 'delete' ],
	setup( props ) {
		const currently = ( name ) => String( props.labels.currentlySetTo ?? '%s' ).replace( '%s', () => name );
		const href = ( path ) => adminHref( typeof path === 'string' ? path : '' );
		return { currently, href };
	},
	template: `
		<form id="update-nav-menu" method="post" enctype="multipart/form-data" @submit.prevent="$emit( 'save' )" @input="editor.touch" @change="editor.touch">
			<h2>{{ labels.menuStructure }}</h2>
			<div class="menu-edit">
				<div id="nav-menu-header">
					<div :class="[ 'major-publishing-actions', 'wp-clearfix', { 'form-invalid': editor.state.invalid } ]">
						<label class="menu-name-label" for="menu-name">{{ labels.menuName }}</label>
						{{ ' ' }}<input name="menu-name" id="menu-name" type="text" class="menu-name regular-text menu-item-textbox form-required" required v-model="editor.state.name" :aria-describedby="addNew ? 'menu-name-desc' : null" @input="editor.checkName" />
						<div class="publishing-action">
							<input type="submit" name="save_menu" id="save_menu_header" class="button button-primary button-large menu-save" :value="menu.saveLabel" :disabled="busy" @click.prevent="$emit( 'save' )" />
						</div>
					</div>
				</div>
				<div id="post-body">
					<div id="post-body-content" class="wp-clearfix">
						<template v-if="! addNew">
							<div v-if="menu.dragInstructions" class="drag-instructions post-body-plain" v-show="editor.items.value.length > 0">
								<p>{{ menu.dragInstructions }}</p>
							</div>
							<BulkActions v-if="menu.bulk" where="top" :on="editor.state.bulk" :shown="editor.items.value.length > 0" :labels="labels" @toggle="editor.setBulk" />
							<div v-if="menu.instructions" id="menu-instructions" :class="[ 'post-body-plain', { 'menu-instructions-inactive': editor.items.value.length > 0 } ]"><p>{{ menu.instructions }}</p></div>
							<div v-if="menu.pendingNotice" class="notice notice-info notice-alt inline"><p>{{ menu.pendingNotice }}</p></div>
							<div v-if="menu.invalidNotice" class="notice notice-error notice-alt inline"><p>{{ menu.invalidNotice }}</p></div>
							<ul :class="[ 'menu', { 'bulk-selection': editor.state.bulk } ]" id="menu-to-edit" :ref="( element ) => { editor.listElement.value = element; }">
								<template v-for="( entry, index ) in editor.items.value" :key="entry.id">
									<li v-if="editor.drag.active && editor.drag.before === entry.id" :class="[ 'sortable-placeholder', 'menu-item-depth-' + editor.drag.depth ]" :style="{ height: editor.drag.height + 'px' }"></li>
									<NavMenusItem
										:entry="entry"
										:labels="labels"
										:columns="columns"
										:bulk="editor.state.bulk"
										:parent-id="editor.parentIdAt( index )"
										:position="index + 1"
										:place="editor.placeOf( index )"
										:style="editor.drag.active && editor.drag.ids.includes( entry.id ) ? 'display: none;' : null"
										@remove="editor.remove( entry )"
										@check="( checked ) => editor.check( entry, checked )"
										@change="editor.touch"
										@key="( event ) => editor.onKey( entry, event )"
										@move="( dir ) => editor.moveItem( entry, dir, 'edit-' + entry.id )"
										@parent="( id ) => editor.setItemParent( entry, id )"
										@order="( order ) => editor.setItemOrder( entry, order )"
									/>
								</template>
								<li v-if="editor.drag.active && editor.drag.before === null" :class="[ 'sortable-placeholder', 'menu-item-depth-' + editor.drag.depth ]" :style="{ height: editor.drag.height + 'px' }"></li>
							</ul>
							<ul v-if="editor.drag.active" class="menu wp-admin-nav-menus-drag-helper" aria-hidden="true" :style="{ position: 'fixed', left: editor.drag.left + 'px', top: editor.drag.top + 'px', width: editor.drag.width + 'px', zIndex: 100000, pointerEvents: 'none', margin: 0 }">
								<li v-for="entry in editor.items.value.filter( ( candidate ) => editor.drag.ids.includes( candidate.id ) )" :key="entry.id" :class="[ 'menu-item', 'menu-item-edit-inactive', 'menu-item-depth-' + Math.max( 0, entry.depth - ( editor.items.value.find( ( candidate ) => candidate.id === editor.drag.ids[ 0 ] )?.depth ?? 0 ) ) ]">
									<div class="menu-item-bar"><div class="menu-item-handle"><span class="item-title"><span class="menu-item-title">{{ entry.shown }}</span></span><span class="item-controls"><span class="item-type">{{ entry.typeLabel }}</span></span></div></div>
								</li>
							</ul>
						</template>
						<p v-else class="post-body-plain" id="menu-name-desc">{{ menu.nameDescription }}</p>

						<BulkActions v-if="! addNew && menu.bulk" where="bottom" :on="editor.state.bulk" :shown="editor.items.value.length > 0" :pending="editor.pending.value" :described-by="editor.state.describedBy" :labels="labels" @toggle="editor.setBulk" @remove="editor.removeChecked" />

						<div class="menu-settings" :style="menu.settingsHidden ? 'display: none;' : null">
							<h3>{{ labels.menuSettings }}</h3>
							<fieldset class="menu-settings-group auto-add-pages">
								<legend class="menu-settings-group-name howto">{{ labels.autoAddLegend }}</legend>
								<div class="menu-settings-input checkbox-input">
									<input type="checkbox" name="auto-add-pages" id="auto-add-pages" value="1" v-model="editor.state.autoAdd" />
									{{ ' ' }}<label for="auto-add-pages">{{ labels.autoAddLabel }}</label>
								</div>
							</fieldset>
							<fieldset v-if="editor.state.locations" class="menu-settings-group menu-theme-locations">
								<legend class="menu-settings-group-name howto">{{ labels.locationLegend }}</legend>
								<div v-for="location in editor.state.locations" :key="location.key" class="menu-settings-input checkbox-input">
									<input type="checkbox" :name="'menu-locations[' + location.key + ']'" :id="'locations-' + location.key" :value="String( menu.id )" v-model="location.checked" :aria-describedby="typeof location.heldBy === 'string' ? 'theme-location-set-' + location.key : null" />
									<label :for="'locations-' + location.key">{{ location.label }}</label>
									<span v-if="typeof location.heldBy === 'string'" class="theme-location-set" :id="'theme-location-set-' + location.key">{{ currently( location.heldBy ) }}</span>
								</div>
							</fieldset>
						</div>
					</div>
				</div>
				<div id="nav-menu-footer">
					<div class="major-publishing-actions">
						<div class="publishing-action">
							<input type="submit" name="save_menu" id="save_menu_footer" class="button button-primary button-large menu-save" :value="menu.saveLabel" :disabled="busy" @click.prevent="$emit( 'save' )" />
						</div>
						<span v-if="menu.footer?.kind === 'cancel'" class="cancel-action"><a class="submitcancel cancellation menu-cancel" :href="href( menu.footer.path )">{{ menu.footer.label }}</a></span>
						<span v-else-if="menu.footer?.kind === 'delete'" class="delete-action"><a class="submitdelete deletion menu-delete" href="#" @click.prevent="$emit( 'delete' )">{{ menu.footer.label }}</a></span>
					</div>
				</div>
			</div>
		</form>
	`,
};
