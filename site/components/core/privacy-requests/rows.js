import LegacyHtml from '../../../kit/LegacyHtml.js';
import InertHtml from '../../../kit/InertHtml.js';

/*
 * The cells of a request list row, in the markup the request tables print them
 * (WP_Privacy_Data_Export_Requests_List_Table and WP_Privacy_Data_Removal_Requests_List_Table:
 * column_email() with its row actions, column_next_steps(); WP_Privacy_Requests_Table:
 * column_status(), column_created_timestamp(), column_default()), from the row's data
 * (wp_admin_privacy_requests_row()). The email, the status and the dates are text; plugin
 * columns are their HTML (kit/LegacyHtml), as classic prints them.
 */

const PHASES = [ 'idle', 'processing', 'success', 'failed' ];
const text = ( value ) => ( value === null || value === undefined ? '' : String( value ) );

/** The address of the requester's link: the row's `mailto:` link, else none (`#`). Pure. */
export const mailtoHref = ( mailto ) => ( /^mailto:/i.test( text( mailto ).trim() ) ? text( mailto ).trim() : '#' );

/**
 * How the tables print a runner action (column_email(), column_next_steps()). Pure.
 *
 * @param {'download'|'sendExport'|'forceErase'|'erase'} action The action.
 * @return {{base: string, classes: string[], again: boolean, successMessage: boolean}} The element's
 *         class, its extra classes, whether its success state has a button (Download personal data
 *         again) and whether that state carries `success-message` (the next steps).
 */
export function runnerMarkup( action ) {
	const exporting = action === 'download' || action === 'sendExport';
	return {
		base: exporting ? 'export-personal-data' : 'remove-personal-data',
		classes: action === 'forceErase' ? [ 'force-remove-personal-data' ] : [],
		again: action === 'download',
		successMessage: action === 'sendExport' || action === 'erase',
	};
}

/**
 * A runner action (Download personal data, Send export link, Force erase personal data, Erase
 * personal data): the classic element with its four state spans, the current one shown and the
 * others `hidden` (setActionState()). Its buttons emit `run`.
 *
 * Props: `action`, `tag` (`span` in the row actions, `div` in the next steps), `texts` (the
 * labels' `{ idle, processing, success, failed, retry }`), `phase` and `progress`.
 */
export const RunnerAction = {
	name: 'PrivacyRequestRunnerAction',
	props: {
		action: { type: String, required: true },
		tag: { type: String, default: 'span' },
		texts: { type: Object, default: () => ( {} ) },
		phase: { type: String, default: 'idle' },
		progress: { type: String, default: '' },
	},
	emits: [ 'run' ],
	setup( props, { emit } ) {
		const markup = () => runnerMarkup( props.action );
		return {
			markup, text,
			stateClass: ( state ) => [ markup().base + '-' + state, { 'success-message': state === 'success' && markup().successMessage, hidden: ( PHASES.includes( props.phase ) ? props.phase : 'idle' ) !== state } ],
			handleClass: () => [ 'button-link', markup().base + '-handle' ],
			progressClass: () => ( markup().base === 'export-personal-data' ? 'export-progress' : 'erasure-progress' ),
			onRun: ( event ) => {
				event?.preventDefault?.();
				event?.stopPropagation?.();
				event?.currentTarget?.blur?.();
				emit( 'run' );
			},
		};
	},
	template: `
		<component :is="tag" :class="[ markup().base, ...markup().classes ]"><span :class="stateClass( 'idle' )"><button type="button" :class="handleClass()" @click="onRun">{{ text( texts.idle ) }}</button></span><span :class="stateClass( 'processing' )">{{ text( texts.processing ) }} <span :class="progressClass()">{{ progress }}</span></span><span :class="stateClass( 'success' )"><button v-if="markup().again" type="button" :class="handleClass()" @click="onRun">{{ text( texts.success ) }}</button><template v-else>{{ text( texts.success ) }}</template></span><span :class="stateClass( 'failed' )">{{ text( texts.failed ) }} <button type="button" :class="handleClass()" @click="onRun">{{ text( texts.retry ) }}</button></span></component>
	`,
};

/** The Requester cell (column_email()): the mailto link, then the row actions. */
const Email = {
	name: 'PrivacyRequestEmail',
	components: { RunnerAction },
	props: {
		item: { type: Object, required: true },
		labels: { type: Object, required: true },
		phaseOf: { type: Function, required: true },
		progressOf: { type: Function, required: true },
		processing: { type: Boolean, default: false },
	},
	emits: [ 'act' ],
	setup( props, { emit } ) {
		const actions = () => {
			const shown = [];
			if ( props.item.actions?.download === true ) {
				shown.push( { key: 'download-data', run: 'download' } );
			}
			if ( props.item.actions?.forceErase === true ) {
				shown.push( { key: 'remove-data', run: 'forceErase' } );
			}
			if ( props.item.actions?.complete?.request ) {
				shown.push( { key: 'complete-request', complete: props.item.actions.complete } );
			}
			return shown;
		};
		// privacy-tools.js marks `.row-actions` processing from a row action's click only: a run
		// started from Next steps finds no `.row-actions` among its parents.
		const rowProcessing = () => props.processing && actions().some( ( action ) => action.run && props.phaseOf( props.item.id, action.run ) === 'processing' );
		return {
			actions, text, mailtoHref, rowProcessing,
			onComplete: ( action, event ) => {
				event?.preventDefault?.();
				emit( 'act', props.item, { kind: 'complete', request: action.complete.request } );
			},
			onRun: ( action ) => emit( 'act', props.item, { kind: 'run', action: action.run } ),
		};
	},
	template: `
		<a :href="mailtoHref( item.mailto )">{{ text( item.email ) }}</a>{{ ' ' }}<div :class="[ 'row-actions', { processing: rowProcessing() } ]"><span v-for="( action, index ) in actions()" :key="action.key" :class="action.key"><span v-if="action.complete"><a href="#" class="complete-request" :aria-label="text( action.complete.label )" @click="onComplete( action, $event )">{{ text( labels.complete ) }}</a></span><RunnerAction v-else :action="action.run" :texts="labels[ action.run ] ?? {}" :phase="phaseOf( item.id, action.run )" :progress="progressOf( item.id, action.run )" @run="onRun( action )" />{{ index < actions().length - 1 ? ' | ' : '' }}</span></div>
	`,
};

/** The Next steps cell (column_next_steps()). */
const NextStep = {
	name: 'PrivacyRequestNextStep',
	components: { RunnerAction },
	props: {
		item: { type: Object, required: true },
		labels: { type: Object, required: true },
		phaseOf: { type: Function, required: true },
		progressOf: { type: Function, required: true },
	},
	emits: [ 'act' ],
	setup( props, { emit } ) {
		const kind = () => text( props.item.nextStep?.kind );
		return {
			kind, text,
			runner: () => ( kind() === 'send-export' ? 'sendExport' : 'erase' ),
			onRetry: ( event ) => {
				event?.preventDefault?.();
				emit( 'act', props.item, { kind: 'retry' } );
			},
			onRemove: ( event ) => {
				event?.preventDefault?.();
				emit( 'act', props.item, { kind: 'remove', request: props.item.nextStep.request } );
			},
			onRun: () => emit( 'act', props.item, { kind: 'run', action: kind() === 'send-export' ? 'sendExport' : 'erase' } ),
		};
	},
	template: `
		<template v-if="kind() === 'waiting'">{{ text( labels.waiting ) }}</template>
		<RunnerAction v-else-if="kind() === 'send-export' || kind() === 'erase'" tag="div" :action="runner()" :texts="labels[ runner() ] ?? {}" :phase="phaseOf( item.id, runner() )" :progress="progressOf( item.id, runner() )" @run="onRun" />
		<button v-else-if="kind() === 'retry'" type="button" class="button-link" :name="'privacy_action_email_retry[' + item.id + ']'" :id="'privacy_action_email_retry[' + item.id + ']'" @click="onRetry">{{ text( labels.retry ) }}</button>
		<a v-else-if="kind() === 'remove' ? Boolean( item.nextStep.request ) : false" href="#" @click="onRemove">{{ text( labels.remove ) }}</a>
	`,
};

/**
 * One cell of a request row (the `cell` slot of core/list-table). Emits `act( item, what )` for a
 * row action or a next step: `{ kind: 'complete'|'remove', request }`, `{ kind: 'retry' }` or
 * `{ kind: 'run', action }`.
 *
 * Props: `item`, `column`, `labels` (the page data's), `phaseOf( id, action )`,
 * `progressOf( id, action )` and `processing` (whether the row's run is going; the row actions
 * show it only for a run of one of them).
 */
export default {
	name: 'PrivacyRequestCell',
	components: { Email, NextStep, LegacyHtml, InertHtml },
	props: {
		item: { type: Object, required: true },
		column: { type: Object, required: true },
		labels: { type: Object, required: true },
		phaseOf: { type: Function, required: true },
		progressOf: { type: Function, required: true },
		processing: { type: Boolean, default: false },
	},
	emits: [ 'act' ],
	setup( props, { emit } ) {
		const cellHtml = () => {
			const cell = props.item?.cells?.[ props.column.key ];
			return typeof cell?.html === 'string' ? cell.html : '';
		};
		const status = () => ( props.item?.status && typeof props.item.status === 'object' ? props.item.status : {} );
		return {
			cellHtml, status, text,
			hasLabel: () => text( status().label ) !== '' && text( status().label ) !== '-',
			onAct: ( ...args ) => emit( 'act', ...args ),
		};
	},
	template: `
		<Email v-if="column.key === 'email'" :item="item" :labels="labels" :phase-of="phaseOf" :progress-of="progressOf" :processing="processing" @act="onAct" />
		<template v-else-if="column.key === 'status'"><span v-if="hasLabel()" :class="[ 'status-label', 'status-' + text( status().key ) ]">{{ text( status().label ) }}<span v-if="status().date" class="status-date">{{ text( status().date ) }}</span></span><template v-else>-</template></template>
		<template v-else-if="column.key === 'created_timestamp'">{{ text( item.requested ) }}</template>
		<NextStep v-else-if="column.key === 'next_steps'" :item="item" :labels="labels" :phase-of="phaseOf" :progress-of="progressOf" @act="onAct" />
		<template v-else-if="cellHtml()"><LegacyHtml v-if="column.core === false" :html="cellHtml()" /><InertHtml v-else :html="cellHtml()" /></template>
	`,
};
