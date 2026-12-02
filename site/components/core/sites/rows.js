import LegacyHtml from '../../../kit/LegacyHtml.js';
import InertHtml from '../../../kit/InertHtml.js';
import InlineMarkup from '../../../kit/InlineMarkup.js';
import { adminHref } from '../dashboard-parts/links.js';
import { actionHref } from '../list-table-parts/row-actions.js';

/*
 * The cells of an All Sites row, in the markup WP_MS_Sites_List_Table::display_rows() prints them
 * (the address with its Edit link, its states and the row actions; the dates; the users count
 * linking to Site Users), from the row's data (_wp_admin_sites_list_row()). Addresses, dates and
 * states are text; a plugin's row action is its inline markup (kit/InlineMarkup: its link kept,
 * its handlers dropped); plugin columns and the {@see 'wpmublogsaction'} Actions column are their
 * HTML (kit/LegacyHtml), as classic prints them.
 */

const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const text = ( value ) => ( value === null || value === undefined ? '' : String( value ) );
const filled = ( value ) => typeof value === 'string' && value !== '';

/** The row actions to show, in order: those with a path, an address or a plugin's markup. Pure. */
export function siteActions( actions ) {
	return list( actions ).filter( ( action ) => action && typeof action.id === 'string' && ( filled( action.path ) || filled( action.href ) || typeof action.markup === 'string' ) );
}

/** Whether a click should be left to the browser: another button, or a modifier key held. Pure. */
export const ownClick = ( event ) => Boolean( event ) && ( ( event.button ?? 0 ) !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey );

/** The classic link attributes of a core action's address: Dashboard's class, Visit's rel. Pure. */
export const hrefAttributes = ( action ) => ( {
	class: action?.id === 'backend' ? 'edit' : null,
	rel: action?.id === 'visit' ? 'bookmark' : null,
} );

/** The address cell (column `blogname`, with handle_row_actions()). */
const Blogname = {
	name: 'SitesBlogname',
	components: { InlineMarkup },
	props: {
		item: { type: Object, required: true },
	},
	emits: [ 'navigate' ],
	setup( props, { emit } ) {
		const blogname = () => props.item?.cells?.blogname ?? {};
		const open = ( path, event ) => {
			if ( ownClick( event ) ) {
				return;
			}
			event?.preventDefault?.();
			emit( 'navigate', path );
		};
		return {
			blogname, text, hrefAttributes, open,
			states: () => list( blogname().states ).filter( ( state ) => state && typeof state.label === 'string' ),
			actions: () => siteActions( props.item?.rowActions ),
			pathHref: ( path ) => adminHref( path ),
			outHref: ( href ) => actionHref( { url: href } ),
			filled,
		};
	},
	template: `
		<strong><a :href="pathHref( blogname().path )" class="edit" @click="open( blogname().path, $event )">{{ text( blogname().url ) }}</a><template v-if="states().length">{{ ' — ' }}<span v-for="( state, index ) in states()" :key="state.key" class="post-state">{{ state.label }}{{ index < states().length - 1 ? $__( ', ', 'default' ) : '' }}</span></template></strong>
		<div v-if="actions().length" class="row-actions"><span v-for="( action, index ) in actions()" :key="action.id" :class="action.id"><InlineMarkup v-if="typeof action.markup === 'string'" :html="action.markup" /><a v-else-if="filled( action.path )" :href="pathHref( action.path )" :aria-label="action.ariaLabel || null" @click="open( action.path, $event )">{{ action.label }}</a><a v-else :href="outHref( action.href )" :class="hrefAttributes( action ).class" :rel="hrefAttributes( action ).rel" :aria-label="action.ariaLabel || null">{{ action.label }}</a>{{ index < actions().length - 1 ? ' | ' : '' }}</span></div>
	`,
};

/**
 * One cell of a row (the `cell` slot of core/list-table). Emits `navigate( path )` for a link the
 * router opens (Edit, the users count, a confirmation).
 */
export default {
	name: 'SitesCell',
	components: { Blogname, LegacyHtml, InertHtml },
	props: {
		item: { type: Object, required: true },
		column: { type: Object, required: true },
	},
	emits: [ 'navigate' ],
	setup( props, { emit } ) {
		const cell = () => props.item?.cells?.[ props.column.key ] ?? {};
		return {
			cell, text,
			cellHtml: () => ( typeof cell().html === 'string' ? cell().html : '' ),
			// A plugin's column, and the Actions column {@see 'wpmublogsaction'} prints: their HTML.
			legacy: () => props.column.core === false || props.column.key === 'plugins',
			usersHref: () => adminHref( cell().path ),
			onNavigate: ( path ) => emit( 'navigate', path ),
			openUsers: ( event ) => {
				if ( ownClick( event ) ) {
					return;
				}
				event?.preventDefault?.();
				emit( 'navigate', cell().path );
			},
		};
	},
	template: `
		<Blogname v-if="column.key === 'blogname'" :item="item" @navigate="onNavigate" />
		<template v-else-if="column.key === 'lastupdated' || column.key === 'registered'">{{ text( cell().text ) }}</template>
		<a v-else-if="column.key === 'users'" :href="usersHref()" @click="openUsers">{{ text( cell().text ) }}</a>
		<template v-else-if="cellHtml()"><LegacyHtml v-if="legacy()" :html="cellHtml()" /><InertHtml v-else :html="cellHtml()" /></template>
	`,
};
