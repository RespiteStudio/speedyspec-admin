import { ref } from 'vue';
import LegacyHtml from '../../../kit/LegacyHtml.js';

/*
 * A plugin's Add menu items box (Adapter): what its callback printed (kit/LegacyHtml, with its
 * scripts), whose classic `menu-item[n][…]` checklist is adapted to the add route.
 *
 * legacyBoxItems() reads the box as addSelectedToMenu() and getItemData( 'add-menu-item', n ) read
 * it: each checked input of `.tabs-panel-active .categorychecklist li` (nothing when the box has no
 * active tab panel), and the `menu-item[n][menu-item-*]` inputs of its `li`, as the route's item,
 * one per `n`. A click on the box's
 * `.submit-add-to-menu` posts them through the column's `add()` (first when one of them is
 * `add-to-top`), with the box's `.button-controls .spinner` active; then the checks and the box's
 * Select All are cleared.
 */

const NAME = /menu-item\[([^\]]*)/;
// The route's field and the `menu-item-*` input it is read from.
const FIELDS = [
	[ 'id', 'db-id' ],
	[ 'objectId', 'object-id' ],
	[ 'object', 'object' ],
	[ 'parentId', 'parent-id' ],
	[ 'position', 'position' ],
	[ 'type', 'type' ],
	[ 'title', 'title' ],
	[ 'url', 'url' ],
	[ 'description', 'description' ],
	[ 'attrTitle', 'attr-title' ],
	[ 'target', 'target' ],
	[ 'classes', 'classes' ],
	[ 'xfn', 'xfn' ],
];
const NUMBERS = new Set( [ 'id', 'objectId', 'parentId', 'position' ] );

/**
 * The checked entries of a box, in document order, as addSelectedToMenu() finds them: in its
 * active tab panel's checklist, none when it has no active tab panel.
 */
function checkedOf( box ) {
	return [ ...( box?.querySelectorAll?.( '.tabs-panel-active .categorychecklist li input:checked' ) ?? [] ) ].filter( ( input ) => NAME.test( input.name ?? '' ) );
}

/**
 * The items a plugin box's checked entries add, as the add route takes them.
 *
 * @param {Element} boxElement The box's content.
 * @return {object[]} Each `{ id, objectId, object, parentId, position, type, title, url,
 *                    description, attrTitle, target, classes, xfn, top }` (`top`: the entry is
 *                    `add-to-top`).
 */
export function legacyBoxItems( boxElement ) {
	// `menuItems[ n ] = …`, keyed as classic keys it: one item per `n`, the last entry's data.
	const byKey = {};
	for ( const checkbox of checkedOf( boxElement ) ) {
		const key = Number.parseInt( NAME.exec( checkbox.name )[ 1 ], 10 );
		const holder = checkbox.closest( 'li' ) ?? boxElement;
		const values = {};
		// getItemData() reads nothing for a key of 0 (or not a number).
		if ( key ) {
			for ( const input of holder.querySelectorAll( 'input' ) ) {
				values[ input.name ] = input.value;
			}
		}
		const item = {};
		for ( const [ field, name ] of FIELDS ) {
			const value = values[ 'menu-item[' + key + '][menu-item-' + name + ']' ];
			item[ field ] = NUMBERS.has( field ) ? Number.parseInt( value ?? '0', 10 ) || 0 : String( value ?? '' );
		}
		item.top = checkbox.classList.contains( 'add-to-top' );
		byKey[ key ] = item;
	}
	return Object.values( byKey );
}

export default {
	name: 'NavMenusLegacyBox',
	components: { LegacyHtml },
	props: {
		html: { type: String, default: '' },
		// `( items, { top } ) => Promise<boolean>`: the column's add.
		add: { type: Function, required: true },
	},
	setup( props ) {
		const root = ref( null );

		async function onClick( event ) {
			const button = event.target?.closest?.( '.submit-add-to-menu' );
			const box = root.value;
			if ( ! button || ! box?.contains( button ) ) {
				return;
			}
			event.preventDefault();
			const checked = checkedOf( box );
			const found = legacyBoxItems( box );
			if ( found.length === 0 ) {
				return;
			}
			const top = checked.some( ( input ) => input.classList.contains( 'add-to-top' ) );
			const spinner = box.querySelector( '.button-controls .spinner' );
			spinner?.classList.add( 'is-active' );
			try {
				if ( await props.add( found.map( ( { top: _top, ...entry } ) => entry ), { top } ) ) {
					for ( const input of checked ) {
						input.checked = false;
					}
					box.querySelectorAll( '.button-controls .select-all' ).forEach( ( input ) => {
						input.checked = false;
					} );
				}
			} finally {
				spinner?.classList.remove( 'is-active' );
			}
		}

		return { root, onClick };
	},
	template: `
		<div ref="root" class="wp-admin-nav-menus-legacy-box" @click="onClick">
			<LegacyHtml :html="html" />
		</div>
	`,
};
