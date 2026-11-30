import InlineMarkup from '../../../kit/InlineMarkup.js';

/*
 * The results row a run leaves after its request's row (appendResultsAfterRow(),
 * privacy-tools.js:53-82).
 */

const list = ( value ) => ( Array.isArray( value ) ? value : [] );

/** The results row's classes: `request-results`, and the request row's confirmed or failed status. Pure. */
export function resultsClasses( rowClasses ) {
	const classes = list( rowClasses );
	return [ 'request-results', ...[ 'status-request-confirmed', 'status-request-failed' ].filter( ( name ) => classes.includes( name ) ) ];
}

/**
 * `tr.request-results`: one `th` across the classic table's five columns, holding
 * `div.notice.inline.notice-alt` with the summary's class and role `alert`, the summary (text) in
 * a paragraph and, when there are any, the runners' messages in a list. Classic inserts the
 * messages as HTML; here they are inline markup (kit/InlineMarkup), which runs nothing.
 *
 * Props: `results` (`{ classes, message, messages }`, runner-state.js summary()) and `rowClasses`
 * (the request row's).
 */
export default {
	name: 'PrivacyRequestResults',
	components: { InlineMarkup },
	props: {
		results: { type: Object, required: true },
		rowClasses: { type: Array, default: () => [] },
	},
	setup( props ) {
		return {
			classes: () => resultsClasses( props.rowClasses ),
			messages: () => list( props.results?.messages ).filter( ( message ) => typeof message === 'string' ),
		};
	},
	template: `
		<tr :class="classes()"><th colspan="5"><div :class="[ 'notice', 'inline', 'notice-alt', results.classes ]" role="alert"><p>{{ results.message }}</p><ul v-if="messages().length"><li v-for="( message, index ) in messages()" :key="index"><InlineMarkup :html="message" /></li></ul></div></th></tr>
	`,
};
