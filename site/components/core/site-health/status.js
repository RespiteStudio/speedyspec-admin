import { computed, ref } from 'vue';
import { decodeEntities } from '../../../kit/Interpolate.js';
import { __ } from '../../../runtime/text.js';
import SiteHealthIssue from './issue.js';
import { heading } from './status-state.js';

/*
 * The Status tab, in the markup of site-health.php (`div.health-check-body.health-check-status-tab`)
 * as site-health.js fills it: the all-clear block (shown at a score of 100, the issues then
 * hidden), the "Site Health Status" heading, the critical and recommended groups (shown once they
 * count an issue), Passed tests (which shows or hides the good group) and the good group. Each
 * group has its count heading, `span.issue-count` the count, and its issues (site-health/issue.js)
 * in `.health-check-accordion.issues`.
 */

/** A count heading split around its `%s`, which the count takes. */
function headingParts( status, count ) {
	const text = heading( status, count );
	const at = text.indexOf( '%s' );
	return at === -1 ? { before: text, after: '', count: null } : { before: text.slice( 0, at ), after: text.slice( at + 2 ), count };
}

export default {
	name: 'SiteHealthStatus',
	components: { SiteHealthIssue },
	props: {
		// The runner's state (site-health/status-state.js emptyStatus()).
		status: { type: Object, required: true },
		allClear: { type: Boolean, default: false },
	},
	setup( props ) {
		const passedShown = ref( false );
		const headings = computed( () => Object.fromEntries( [ 'critical', 'recommended', 'good' ].map( ( status ) => [ status, headingParts( status, props.status.issues[ status ] ) ] ) ) );
		// Strings with character references are kept out of the template.
		const criticalText = computed( () => decodeEntities( __( 'Critical issues are items that may have a high impact on your site&#8217;s performance or security. Resolving these issues should be prioritized.', 'default' ) ) );
		return { passedShown, headings, criticalText };
	},
	template: `
		<div class="health-check-body health-check-status-tab hide-if-no-js">
			<div :class="[ 'site-status-all-clear', { hide: ! allClear } ]">
				<p class="icon">
					<span class="dashicons dashicons-smiley" aria-hidden="true"></span>
				</p>
				<p class="encouragement">{{ $__( 'Great job!', 'default' ) }}</p>
				<p>{{ $__( 'Everything is running smoothly here.', 'default' ) }}</p>
			</div>
			<div :class="[ 'site-status-has-issues', { hide: allClear } ]">
				<h2>{{ $__( 'Site Health Status', 'default' ) }}</h2>
				<p>{{ $__( 'The site health check shows information about your WordPress configuration and items that may need your attention.', 'default' ) }}</p>
				<div :class="[ 'site-health-issues-wrapper', { hidden: status.issues.critical < 1 } ]" id="health-check-issues-critical">
					<h3 class="site-health-issue-count-title">{{ headings.critical.before }}<span v-if="headings.critical.count !== null" class="issue-count">{{ headings.critical.count }}</span>{{ headings.critical.after }}</h3>
					<p>{{ criticalText }}</p>
					<div id="health-check-site-status-critical" class="health-check-accordion issues">
						<SiteHealthIssue v-for="( issue, index ) in status.lists.critical" :key="index" :issue="issue" />
					</div>
				</div>
				<div :class="[ 'site-health-issues-wrapper', { hidden: status.issues.recommended < 1 } ]" id="health-check-issues-recommended">
					<h3 class="site-health-issue-count-title">{{ headings.recommended.before }}<span v-if="headings.recommended.count !== null" class="issue-count">{{ headings.recommended.count }}</span>{{ headings.recommended.after }}</h3>
					<p>{{ $__( 'Recommended items are considered beneficial to your site, although not as important to prioritize as a critical issue. They may include improvements in areas such as security, performance, and user experience.', 'default' ) }}</p>
					<div id="health-check-site-status-recommended" class="health-check-accordion issues">
						<SiteHealthIssue v-for="( issue, index ) in status.lists.recommended" :key="index" :issue="issue" />
					</div>
				</div>
			</div>
			<div class="site-health-view-more">
				<button type="button" class="button site-health-view-passed" :aria-expanded="passedShown ? 'true' : 'false'" aria-controls="health-check-issues-good" @click="passedShown = ! passedShown">
					{{ $__( 'Passed tests', 'default' ) }}
					<span class="icon"></span>
				</button>
			</div>
			<div :class="[ 'site-health-issues-wrapper', { hidden: ! passedShown } ]" id="health-check-issues-good">
				<h3 class="site-health-issue-count-title">{{ headings.good.before }}<span v-if="headings.good.count !== null" class="issue-count">{{ headings.good.count }}</span>{{ headings.good.after }}</h3>
				<div id="health-check-site-status-good" class="health-check-accordion issues">
					<SiteHealthIssue v-for="( issue, index ) in status.lists.good" :key="index" :issue="issue" />
				</div>
			</div>
		</div>
	`,
};
