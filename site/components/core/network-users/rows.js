import LegacyHtml from '../../../kit/LegacyHtml.js';
import InertHtml from '../../../kit/InertHtml.js';
import InlineMarkup from '../../../kit/InlineMarkup.js';
import { actionHref } from '../list-table-parts/row-actions.js';

/*
 * The cells of a network Users row, in the markup WP_MS_Users_List_Table prints them (the avatar
 * and login with the super admin mark and the row actions; the name; the email link; the
 * registration date; the user's sites, each with its Edit and View links), from the row's data
 * (_wp_admin_network_users_list_row()). Logins, names, emails, dates and site addresses are
 * text; a plugin's row action is its inline markup (kit/InlineMarkup: its link kept, its
 * handlers dropped); a plugin's site action, plugin columns and a filtered avatar are their HTML
 * (kit/LegacyHtml), as classic prints them.
 */

const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const text = ( value ) => ( value === null || value === undefined ? '' : String( value ) );
const filled = ( value ) => typeof value === 'string' && value !== '';
const classList = ( value ) => list( value ).filter( ( name ) => typeof name === 'string' && /^[A-Za-z0-9_-]+$/.test( name ) );

/** Whether `href` is a path of the admin (no scheme, not protocol-relative), which the router opens. Pure. */
export const isAdminPath = ( href ) => filled( href ) && ! /^[a-z][a-z0-9+.-]*:/i.test( href.trim() ) && ! href.trim().startsWith( '//' );

/** Whether a click should be left to the browser: another button, or a modifier key held. Pure. */
export const ownClick = ( event ) => Boolean( event ) && ( ( event.button ?? 0 ) !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey );

/** The row actions to show, in order: those with an address and those with a plugin's markup. Pure. */
export function userActions( actions ) {
	return list( actions ).filter( ( action ) => action && typeof action.action === 'string' && ( filled( action.href ) || typeof action.html === 'string' ) );
}

/** A site's actions to show, in order: those with an address and those with a plugin's HTML. Pure. */
export function siteActions( actions ) {
	return list( actions ).filter( ( action ) => action && typeof action.key === 'string' && ( filled( action.href ) || typeof action.html === 'string' ) );
}

/** The `href` of the email link: only a `mailto:` address, else none. Pure. */
export const mailHref = ( href ) => ( /^mailto:/i.test( text( href ).trim() ) && ! /[\u0000-\u001f\u007f]/.test( text( href ) ) ? text( href ).trim() : null );

/** Opens an admin path through the page (`navigate`), unless the browser should have the click. */
function opener( emit ) {
	return ( href, event ) => {
		if ( ownClick( event ) || ! isAdminPath( href ) ) {
			return;
		}
		event?.preventDefault?.();
		emit( 'navigate', href );
	};
}

/** The username cell (column `username`, with handle_row_actions()). */
const Username = {
	name: 'NetworkUsersUsername',
	components: { LegacyHtml, InlineMarkup },
	props: {
		item: { type: Object, required: true },
	},
	emits: [ 'navigate' ],
	setup( props, { emit } ) {
		const username = () => props.item.username ?? {};
		return {
			username, text, filled, classList,
			open: opener( emit ),
			actions: () => userActions( props.item.rowActions ),
			href: ( path ) => actionHref( { url: path } ),
			avatarSrc: () => ( typeof username().avatar === 'string' && /^https?:\/\//i.test( username().avatar ) ? username().avatar : null ),
		};
	},
	template: `
		<LegacyHtml v-if="typeof username().avatarHtml === 'string'" tag="span" :html="username().avatarHtml" /><img v-else-if="avatarSrc()" alt="" :src="avatarSrc()" class="avatar avatar-32 photo" height="32" width="32" loading="lazy" decoding="async" />{{ ' ' }}<strong><a v-if="filled( username().editUrl )" :href="href( username().editUrl )" @click="open( username().editUrl, $event )">{{ text( username().login ) }}</a><template v-else>{{ text( username().login ) }}</template><template v-if="username().superAdmin === true">{{ ' — ' + $__( 'Super Admin', 'default' ) }}</template></strong>
		<div v-if="actions().length" class="row-actions"><span v-for="( action, index ) in actions()" :key="action.action" :class="action.action"><InlineMarkup v-if="typeof action.html === 'string'" :html="action.html" /><a v-else :href="href( action.href )" :class="classList( action.classes )" @click="open( action.href, $event )">{{ text( action.label ) }}</a>{{ index < actions().length - 1 ? ' | ' : '' }}</span></div>
	`,
};

/**
 * The sites cell (column `blogs`, column_blogs()): for each site its span (with the classes
 * WordPress gives, or none), its address linking to Edit Site, and its actions in
 * `small.row-actions`, then a `br`.
 */
const Blogs = {
	name: 'NetworkUsersBlogs',
	components: { LegacyHtml },
	props: {
		item: { type: Object, required: true },
	},
	emits: [ 'navigate' ],
	setup( props, { emit } ) {
		return {
			text, classList,
			open: opener( emit ),
			sites: () => list( props.item?.sites ).filter( ( site ) => site && Number.isInteger( site.id ) ),
			actions: ( site ) => siteActions( site.actions ),
			// classic prints a bare `<span>` when the filter gave no class.
			spanAttrs: ( site ) => ( classList( site.class ).length ? { class: classList( site.class ).join( ' ' ) } : {} ),
			href: ( path ) => actionHref( { url: path } ),
		};
	},
	template: `
		<template v-for="site in sites()" :key="site.id"><span v-bind="spanAttrs( site )"><a :href="href( site.href )" @click="open( site.href, $event )">{{ text( site.label ) }}</a>{{ ' ' }}<small class="row-actions"><span v-for="( action, index ) in actions( site )" :key="action.key" :class="action.key"><LegacyHtml v-if="typeof action.html === 'string'" tag="span" :html="action.html" /><a v-else :href="href( action.href )" :class="classList( action.classes ).length ? classList( action.classes ) : null" @click="open( action.href, $event )">{{ text( action.label ) }}</a>{{ index < actions( site ).length - 1 ? ' | ' : '' }}</span></small></span><br /></template>
	`,
};

/**
 * One cell of a row (the `cell` slot of core/list-table). Emits `navigate( path )` for a link the
 * router opens (Edit User, the delete confirmation, Edit Site).
 */
export default {
	name: 'NetworkUsersCell',
	components: { Username, Blogs, LegacyHtml, InertHtml },
	props: {
		item: { type: Object, required: true },
		column: { type: Object, required: true },
	},
	emits: [ 'navigate' ],
	setup( props, { emit } ) {
		const cellHtml = () => {
			const cell = props.item?.cells?.[ props.column.key ];
			return typeof cell?.html === 'string' ? cell.html : '';
		};
		return {
			cellHtml, mailHref, text,
			onNavigate: ( path ) => emit( 'navigate', path ),
		};
	},
	template: `
		<Username v-if="column.key === 'username'" :item="item" @navigate="onNavigate" />
		<template v-else-if="column.key === 'name'"><template v-if="item.nameUnknown === true"><span aria-hidden="true">{{ '—' }}</span><span class="screen-reader-text">{{ text( item.name ) }}</span></template><template v-else>{{ text( item.name ) }}</template></template>
		<a v-else-if="column.key === 'email'" :href="mailHref( item.email?.href )">{{ text( item.email?.text ) }}</a>
		<template v-else-if="column.key === 'registered'">{{ text( item.registered ) }}</template>
		<Blogs v-else-if="column.key === 'blogs'" :item="item" @navigate="onNavigate" />
		<template v-else-if="cellHtml()"><LegacyHtml v-if="column.core === false" :html="cellHtml()" /><InertHtml v-else :html="cellHtml()" /></template>
	`,
};
