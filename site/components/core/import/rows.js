import { computed } from 'vue';
import { __, _x, sprintf } from '../../../runtime/text.js';
import InlineMarkup, { sanitizeMarkup } from '../../../kit/InlineMarkup.js';
import { adminHref } from '../dashboard-parts/links.js';

/*
 * The importer rows of Import (wp-admin/import.php): `table.widefat.importers.striped` of
 * `tr.importer-item`, each with `td.import-system` (`span.importer-title`, the name, and
 * `span.importer-action`, the action and " | Details") and `td.desc` (`span.importer-desc`), from
 * WordPress's rows (wp_admin_importer_row()). Names and descriptions go through kit/InlineMarkup:
 * classic prints them raw, here nothing in them runs.
 *
 * The links are marked as classic marks them, so that plugin styles and scripts that look for them
 * find them: Install Now is `a.install-now` with `data-slug` and `data-name`, Run Importer of an
 * installed importer `a.activate-now`, Details `a.thickbox.open-plugin-details-modal`. While its
 * install runs, Install Now is `updating-message` with updates.js's texts (actionLink()).
 */

const text = ( value ) => ( value === null || value === undefined ? '' : String( value ) );

/** The text of inline markup, as a reader hears it (the elements InlineMarkup keeps). Pure. */
function plain( nodes ) {
	return nodes.map( ( node ) => ( typeof node === 'string' ? node : plain( node.children ?? [] ) ) ).join( '' );
}

/**
 * The importer's name as text, the `data-name` classic gives Install Now and updates.js reads for
 * its messages.
 *
 * @param {object} row The row (`name`, inline markup).
 * @return {string} The text.
 */
export const importerName = ( row ) => plain( sanitizeMarkup( text( row?.name ) ) );

/** The classic address of an importer's plugin information (the Thickbox link's, without its frame size). Pure. */
export const informationPath = ( slug ) => 'plugin-install.php?tab=plugin-information&plugin=' + encodeURIComponent( slug ) + '&from=import';

/**
 * The action link of a row as updates.js draws it while its install runs or after: the classes,
 * the text and the label for assistive technology. Pure.
 *
 * @param {object}      action The row's action (`kind`, `label`, `ariaLabel`).
 * @param {object|null} state  The install's step (`phase`: `installing`), or null.
 * @param {string}      name   The importer's name.
 * @return {{classes: string[], text: string, ariaLabel: string|null}} The link.
 */
export function actionLink( action, state, name ) {
	if ( action?.kind === 'install' && state?.phase === 'installing' ) {
		return { classes: [ 'install-now', 'updating-message' ], text: __( 'Installing...', 'default' ), ariaLabel: sprintf( _x( 'Installing %s...', 'plugin', 'default' ), name ) };
	}
	const classes = { install: [ 'install-now' ], activate: [ 'activate-now' ] };
	return { classes: classes[ action?.kind ] ?? [], text: text( action?.label ), ariaLabel: typeof action?.ariaLabel === 'string' ? action.ariaLabel : null };
}

const Row = {
	name: 'ImporterRow',
	components: { InlineMarkup },
	props: {
		row: { type: Object, required: true },
		state: { type: Object, default: null },
	},
	emits: [ 'act', 'details' ],
	setup( props, { emit } ) {
		const action = computed( () => ( props.row.action && typeof props.row.action === 'object' ? props.row.action : {} ) );
		const name = computed( () => importerName( props.row ) );
		const details = computed( () => ( props.row.details && typeof props.row.details.slug === 'string' && props.row.details.slug !== '' ? props.row.details : null ) );

		function press( event ) {
			event?.preventDefault?.();
			emit( 'act', props.row );
		}

		function openDetails( event ) {
			event?.preventDefault?.();
			emit( 'details', details.value.slug );
		}

		return {
			action, name, details, press, openDetails,
			shown: computed( () => actionLink( action.value, props.state, name.value ) ),
			href: computed( () => ( action.value.kind === 'run' ? adminHref( text( action.value.path ) ) : '#' ) ),
			detailsHref: computed( () => ( details.value ? adminHref( informationPath( details.value.slug ) ) : '' ) ),
		};
	},
	template: `
		<tr class="importer-item">
			<td class="import-system">
				<span class="importer-title"><InlineMarkup :html="row.name ?? ''" /></span>
				<span class="importer-action"><InlineMarkup v-if="action.kind === 'text'" :html="action.markup ?? ''" /><a v-else-if="action.kind" :href="href" :class="shown.classes" :aria-label="shown.ariaLabel" :data-slug="action.kind === 'install' ? action.slug : undefined" :data-name="action.kind === 'install' ? name : undefined" @click="press">{{ shown.text }}</a><template v-if="details">{{ ' | ' }}<a :href="detailsHref" class="thickbox open-plugin-details-modal" :aria-label="details.ariaLabel" @click="openDetails">{{ $__( 'Details', 'default' ) }}</a></template></span>
			</td>
			<td class="desc">
				<span class="importer-desc"><InlineMarkup :html="row.description ?? ''" /></span>
			</td>
		</tr>
	`,
};

/**
 * The table of rows. Props: `rows`, `states` (each install's step by row id: `{ phase }`). Emits
 * `act( row )` and `details( slug )`.
 */
export default {
	name: 'ImporterRows',
	components: { Row },
	props: {
		rows: { type: Array, default: () => [] },
		states: { type: Object, default: () => ( {} ) },
	},
	emits: [ 'act', 'details' ],
	template: `
		<table class="widefat importers striped">
			<tbody>
				<Row v-for="row in rows" :key="row.id" :row="row" :state="states[ row.id ] ?? null" @act="$emit( 'act', $event )" @details="$emit( 'details', $event )" />
			</tbody>
		</table>
	`,
};
