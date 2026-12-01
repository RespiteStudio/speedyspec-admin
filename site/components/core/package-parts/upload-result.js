import { computed } from 'vue';
import LegacyHtml from '../../../kit/LegacyHtml.js';
import InlineMarkup from '../../../kit/InlineMarkup.js';
import { adminHref } from '../dashboard-parts/links.js';

/*
 * The overwrite comparison an upload result shows when the package is already installed, as
 * Plugin_Installer_Skin::do_overwrite() and Theme_Installer_Skin::do_overwrite() print it: the
 * heading, the comparison table, the notice (or, when the overwrite is blocked, its reasons), the
 * expired text, and Replace current with uploaded (or Replace installed with uploaded) and Cancel
 * and go back. Add Plugins and Add Themes show it the same way.
 *
 * Then the results of an upload that use it, as `update.php`'s `upload-plugin` and `upload-theme`
 * steps print them (UploadResult, ThemeUploadResult): Add Plugins, Add Themes and the native
 * `update.php` page show them, so they are shared, not a page's.
 *
 * Everything WordPress decides is data: the texts, the rows and which values differ, whether the
 * overwrite is blocked and its reasons. What plugins filtered (the table, the actions) is plugin
 * output, shown through kit/LegacyHtml.
 */

const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const text = ( value ) => ( value === null || value === undefined ? '' : String( value ) );

/**
 * Props: `overwrite` (the result's `overwrite`), `busy`. Emits `overwrite( comparison )` (the
 * replace action) and `cancel` (Cancel and go back), neither while `busy`.
 */
export const UploadOverwrite = {
	name: 'UploadOverwrite',
	components: { LegacyHtml, InlineMarkup },
	props: {
		overwrite: { type: Object, required: true },
		busy: { type: Boolean, default: false },
	},
	emits: [ 'overwrite', 'cancel' ],
	setup( props, { emit } ) {
		function replace( event ) {
			event?.preventDefault?.();
			if ( ! props.busy ) {
				emit( 'overwrite', props.overwrite );
			}
		}

		function cancel( event ) {
			event?.preventDefault?.();
			if ( ! props.busy ) {
				emit( 'cancel' );
			}
		}

		return {
			replace,
			cancel,
			rows: computed( () => list( props.overwrite.rows ).filter( ( row ) => row && typeof row === 'object' ) ),
			warnings: computed( () => list( props.overwrite.warnings ).filter( ( warning ) => typeof warning === 'string' ) ),
		};
	},
	template: `
		<h2 class="update-from-upload-heading">{{ overwrite.heading }}</h2>
		<LegacyHtml v-if="typeof overwrite.tableHtml === 'string'" :html="overwrite.tableHtml" />
		<table v-else class="update-from-upload-comparison"><tbody>
			<tr><th></th><th>{{ overwrite.columns?.current }}</th><th>{{ overwrite.columns?.uploaded }}</th></tr>
			<tr v-for="( row, index ) in rows" :key="index"><td class="name-label">{{ row.label }}</td><td>{{ row.current }}</td><td :class="{ warning: row.differs === true }">{{ row.uploaded }}</td></tr>
		</tbody></table>
		<p v-if="! overwrite.blocked" class="update-from-upload-notice"><InlineMarkup :html="warnings[ 0 ] ?? ''" /></p>
		<template v-else>
			<p>{{ overwrite.blockedIntro }}</p>
			<ul class="ul-disc"><li v-for="( reason, index ) in warnings" :key="index">{{ reason }}</li></ul>
		</template>
		<p class="update-from-upload-expired hidden">{{ overwrite.expired }}</p>
		<LegacyHtml v-if="typeof overwrite.actionsHtml === 'string'" class="update-from-upload-actions" :html="overwrite.actionsHtml" />
		<p v-else class="update-from-upload-actions"><template v-if="! overwrite.blocked"><a class="button button-primary update-from-upload-overwrite" href="#" @click="replace">{{ overwrite.label }}</a>{{ ' ' }}</template><a class="button" href="#" @click="cancel">{{ overwrite.cancelLabel }}</a></p>
	`,
};

/**
 * The result of an upload. Props: `result` (the route's answer), `busy`. Emits `activate( action )`
 * (Activate Plugin's request), `overwrite( comparison )` (Replace current with uploaded), `cancel`
 * (Cancel and go back). The overwrite comparison is UploadOverwrite, above. What plugins filter
 * there is plugin output; its admin links open through the router. Add Plugins and `update.php`'s
 * `upload-plugin` show it.
 */
export const UploadResult = {
	name: 'PluginUploadResult',
	components: { LegacyHtml, InlineMarkup, UploadOverwrite },
	props: {
		result: { type: Object, required: true },
		busy: { type: Boolean, default: false },
	},
	emits: [ 'activate', 'overwrite', 'cancel' ],
	setup( props, { emit } ) {
		const overwrite = computed( () => ( props.result.overwrite && typeof props.result.overwrite === 'object' ? props.result.overwrite : null ) );
		const actions = computed( () => list( props.result.actions ).filter( ( action ) => typeof action?.label === 'string' ) );

		function run( action, event ) {
			if ( action.request ) {
				event?.preventDefault?.();
				if ( ! props.busy ) {
					emit( 'activate', action );
				}
			}
		}

		return {
			overwrite,
			actions,
			log: computed( () => list( props.result.log ).filter( ( line ) => typeof line === 'string' ) ),
			href: ( action ) => ( action.request ? '#' : adminHref( text( action.path ) ) || '#' ),
			run,
		};
	},
	template: `
		<div class="wp-admin-plugin-upload-result">
			<h2>{{ result.heading }}</h2>
			<p v-for="( line, index ) in log" :key="index"><InlineMarkup :html="line" /></p>
			<UploadOverwrite v-if="overwrite" :overwrite="overwrite" :busy="busy" @overwrite="( comparison ) => $emit( 'overwrite', comparison )" @cancel="$emit( 'cancel' )" />
			<template v-else>
				<LegacyHtml v-if="typeof result.actionsHtml === 'string'" :html="result.actionsHtml" />
				<p v-else-if="actions.length > 0"><template v-for="( action, index ) in actions" :key="action.key ?? index"><template v-if="index > 0">{{ ' ' }}</template><a :class="{ button: action.request, 'button-primary': action.request }" :href="href( action )" @click="run( action, $event )">{{ action.label }}</a></template></p>
			</template>
		</div>
	`,
};

/**
 * The result of an upload. Props: `result` (the route's answer), `busy`. Emits `activate( action )`
 * (Activate's request), `overwrite( comparison )` (Replace installed with uploaded), `cancel`
 * (Cancel and go back), `open( path )` (Live Preview, Go to Themes page). The overwrite
 * comparison is UploadOverwrite, above. What plugins filter there is plugin output; its admin
 * links open through the router's document rule. Add Themes and `update.php`'s `upload-theme`
 * show it.
 */
export const ThemeUploadResult = {
	name: 'ThemeUploadResult',
	components: { LegacyHtml, InlineMarkup, UploadOverwrite },
	props: {
		result: { type: Object, required: true },
		busy: { type: Boolean, default: false },
	},
	emits: [ 'activate', 'overwrite', 'cancel', 'open' ],
	setup( props, { emit } ) {
		const overwrite = computed( () => ( props.result.overwrite && typeof props.result.overwrite === 'object' ? props.result.overwrite : null ) );

		function run( action, event ) {
			event?.preventDefault?.();
			if ( props.busy ) {
				return;
			}
			if ( action.request ) {
				emit( 'activate', action );
			} else if ( typeof action.path === 'string' && action.path !== '' ) {
				emit( 'open', action.path );
			}
		}

		return {
			overwrite, run,
			actions: computed( () => list( props.result.actions ).filter( ( action ) => typeof action?.label === 'string' ) ),
			log: computed( () => list( props.result.log ).filter( ( line ) => typeof line === 'string' ) ),
			href: ( action ) => ( action.request ? '#' : adminHref( text( action.path ) ) || '#' ),
		};
	},
	template: `
		<div class="wp-admin-theme-upload-result">
			<h2>{{ result.heading }}</h2>
			<p v-for="( line, index ) in log" :key="index"><InlineMarkup :html="line" /></p>
			<UploadOverwrite v-if="overwrite" :overwrite="overwrite" :busy="busy" @overwrite="( comparison ) => $emit( 'overwrite', comparison )" @cancel="$emit( 'cancel' )" />
			<template v-else>
				<LegacyHtml v-if="typeof result.actionsHtml === 'string'" :html="result.actionsHtml" />
				<p v-else-if="actions.length > 0"><template v-for="( action, index ) in actions" :key="action.key ?? index"><template v-if="index > 0">{{ ' | ' }}</template><a :class="{ activatelink: action.key === 'activate', 'hide-if-no-customize': action.key === 'preview', 'load-customize': action.key === 'preview' }" :href="href( action )" @click="run( action, $event )">{{ action.label }}</a></template></p>
			</template>
		</div>
	`,
};
