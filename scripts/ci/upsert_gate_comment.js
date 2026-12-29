/**
 * Shared Sticky PR Gate Comment, CI Inspection, and Unified Dashboard Renderer — CuraGrant
 */

const MARKER = '<!-- curagrant-gate-status-bot -->';
const META_PREFIX = '<!-- curagrant-gate-meta:';
const META_SUFFIX = ' -->';

const GATE_LABELS = [
  'security-passed',
  'needs-compliance',
  'needs-security-fix',
  'security-rejected',
  'needs-ci-fix',
  'ci-pending',
];

const CI_JOBS = [
  { key: 'contracts', pattern: /soroban contracts|contract/i, exclude: /sdk|web/i, label: 'Soroban Contracts CI (contracts/)' },
  { key: 'api', pattern: /backend api|go/i, exclude: null, label: 'Go Backend API CI (services/api/)' },
  { key: 'web-and-sdk', pattern: /sdk & web|web|sdk/i, exclude: null, label: 'SDK & Web App CI (packages/, apps/web/)' },
  { key: 'secrets', pattern: /secret scan|gitleaks/i, exclude: null, label: 'Secret Scan (Gitleaks)' },
];

const SELF_WORKFLOW_NAMES = ['PR Security Gate', 'PR CI Status Sync'];
const SELF_JOB_NAMES = new Set([
  '📋 Issue Compliance & Scope Check',
  '🔬 Malicious Code Scanner',
  '🚦 Security Gate Decision',
  '🔄 Sync CI Status to PR Gate Comment',
]);

function isTrustedPR({ pr, repoOwner }) {
  const author = (pr.user?.login || '').toLowerCase();
  const isMaintainerPR = author === (repoOwner || '').toLowerCase() || author === 'emarkees';
  const isDependabot = author === 'dependabot[bot]' || author === 'dependabot';
  const isReleaseSync = pr.head?.ref === 'develop' && pr.base?.ref === 'main';
  return {
    isTrusted: isMaintainerPR || isDependabot || isReleaseSync,
    isMaintainerPR,
    isDependabot,
    isReleaseSync,
  };
}

function encodeGateMeta(meta) {
  const b64 = Buffer.from(JSON.stringify(meta), 'utf8').toString('base64');
  return `${META_PREFIX}${b64}${META_SUFFIX}`;
}

function decodeGateMeta(body) {
  if (!body) return null;
  const start = body.indexOf(META_PREFIX);
  if (start === -1) return null;
  const contentStart = start + META_PREFIX.length;
  const end = body.indexOf(META_SUFFIX, contentStart);
  if (end === -1) return null;
  try {
    return JSON.parse(Buffer.from(body.slice(contentStart, end).trim(), 'base64').toString('utf8'));
  } catch {
    return null;
  }
}

async function findStickyComment({ github, owner, repo, prNumber }) {
  const comments = await github.paginate(github.rest.issues.listComments, {
    owner,
    repo,
    issue_number: prNumber,
    per_page: 100,
  });
  for (let i = comments.length - 1; i >= 0; i--) {
    if ((comments[i].body || '').includes(MARKER)) {
      return comments[i];
    }
  }
  return null;
}

async function upsertGateComment({ github, context, prNumber, body }) {
  const owner = context.repo.owner;
  const repo = context.repo.repo;
  const markedBody = body.includes(MARKER) ? body : `${MARKER}\n${body}`;

  const existing = await findStickyComment({ github, owner, repo, prNumber });
  if (existing) {
    await github.rest.issues.updateComment({
      owner,
      repo,
      comment_id: existing.id,
      body: markedBody,
    });
    return { action: 'updated', commentId: existing.id };
  }

  const created = await github.rest.issues.createComment({
    owner,
    repo,
    issue_number: prNumber,
    body: markedBody,
  });
  return { action: 'created', commentId: created?.data?.id || null };
}

async function syncGateLabels({ github, context, prNumber, targetLabel }) {
  const owner = context.repo.owner;
  const repo = context.repo.repo;

  if (targetLabel) {
    try {
      await github.rest.issues.addLabels({
        owner,
        repo,
        issue_number: prNumber,
        labels: [targetLabel],
      });
    } catch (err) {
      console.error(`⚠️ Could not add label ${targetLabel} to PR #${prNumber}: ${err.message}`);
    }
  }

  for (const label of GATE_LABELS) {
    if (label === targetLabel) continue;
    try {
      await github.rest.issues.removeLabel({
        owner,
        repo,
        issue_number: prNumber,
        name: label,
      });
    } catch {
      // Ignore if label not present
    }
  }
}

function getCIRecommendation(jobName) {
  const n = (jobName || '').toLowerCase();
  if (n.includes('soroban') || (n.includes('contract') && !n.includes('sdk'))) {
    return {
      where: '`contracts/grant-escrow/src/`',
      how: 'Run `cargo fmt --manifest-path contracts/Cargo.toml && cargo clippy --manifest-path contracts/Cargo.toml --all-targets -- -D warnings && cargo test --manifest-path contracts/Cargo.toml`.',
    };
  }
  if (n.includes('backend') || n.includes('go')) {
    return {
      where: '`services/api/`',
      how: 'Run `cd services/api && go vet ./... && go test -race -v ./...`.',
    };
  }
  if (n.includes('sdk') || n.includes('web')) {
    return {
      where: '`packages/contract-client/` or `apps/web/`',
      how: 'Run `npm run typecheck && npm test && npm run build`.',
    };
  }
  return {
    where: 'Check the linked GitHub Actions workflow run log.',
    how: 'Reproduce the failing step locally and push a fix commit.',
  };
}

async function inspectCIForSha({ github, owner, repo, headSha }) {
  const runsRes = await github.rest.actions.listWorkflowRunsForRepo({
    owner,
    repo,
    head_sha: headSha,
    per_page: 50,
  });

  const ciRunsRaw = (runsRes.data.workflow_runs || []).filter(
    r =>
      !SELF_WORKFLOW_NAMES.some(selfName => (r.name || '').includes(selfName)) &&
      r.event !== 'pull_request_target' &&
      r.event !== 'workflow_run'
  );

  const latestRunsMap = new Map();
  for (const run of ciRunsRaw) {
    const key = run.workflow_id || run.name || run.id;
    const prev = latestRunsMap.get(key);
    if (!prev || new Date(run.created_at) > new Date(prev.created_at)) {
      latestRunsMap.set(key, run);
    }
  }
  const relevantRuns = Array.from(latestRunsMap.values());

  if (relevantRuns.length === 0) {
    return { state: 'not_started', passedJobs: [], failedJobs: [], pendingJobs: [], allJobs: [] };
  }

  const failConclusions = new Set(['failure', 'timed_out', 'cancelled', 'startup_failure', 'action_required']);
  const passConclusions = new Set(['success', 'skipped', 'neutral']);
  const failedJobs = [];
  const passedJobs = [];
  const pendingJobs = [];
  const allJobs = [];

  for (const run of relevantRuns) {
    const jobsRes = await github.rest.actions.listJobsForWorkflowRun({
      owner,
      repo,
      run_id: run.id,
      per_page: 50,
    });
    for (const job of jobsRes.data.jobs || []) {
      if (SELF_JOB_NAMES.has(job.name)) continue;
      if (job.status !== 'completed') {
        const entry = { name: job.name, status: 'pending', conclusion: job.status, failedSteps: [], url: job.html_url || run.html_url };
        pendingJobs.push(entry);
        allJobs.push(entry);
      } else if (failConclusions.has(job.conclusion)) {
        const failedSteps = (job.steps || []).filter(s => s.conclusion === 'failure').map(s => s.name);
        const entry = { name: job.name, status: 'failed', conclusion: job.conclusion, failedSteps, url: job.html_url || run.html_url, recommendation: getCIRecommendation(job.name) };
        failedJobs.push(entry);
        allJobs.push(entry);
      } else if (passConclusions.has(job.conclusion)) {
        const entry = { name: job.name, status: 'passed', conclusion: job.conclusion, failedSteps: [], url: job.html_url || run.html_url };
        passedJobs.push(entry);
        allJobs.push(entry);
      }
    }
  }

  let state = 'passed';
  if (pendingJobs.length > 0) state = 'running';
  else if (failedJobs.length > 0) state = 'failed';
  return { state, passedJobs, failedJobs, pendingJobs, allJobs };
}

function renderUnifiedGateComment({
  prNumber,
  prAuthor,
  headSha,
  issueCompliant,
  scanClean,
  issueReason,
  scanReport,
  linkedIssue,
  issueTitle,
  scopeReport,
  trustedRole,
  ciResult,
  securityGatePending,
  timestamp,
}) {
  const shortSha = (headSha || '').slice(0, 7) || 'unknown';
  const hasFailure = !scanClean || !issueCompliant || ciResult.state === 'failed';
  const allPassed = !securityGatePending && scanClean && issueCompliant && ciResult.state === 'passed';

  const headline = hasFailure
    ? '❌ Action Required'
    : allPassed
    ? trustedRole
      ? `✅ Passed (${trustedRole})`
      : '✅ Passed'
    : '⏳ Security Clean — Waiting for CI';

  let body = `${MARKER}\n`;
  body += `## 🛡️ CuraGrant PR Gate Status — ${headline}\n\n`;
  body += `**PR:** #${prNumber} by @${prAuthor} | **Commit:** \`${shortSha}\``;
  if (linkedIssue) body += ` | **Linked Issue(s):** ${linkedIssue}`;
  body += `\n`;
  if (issueTitle) body += `**Issue Details:** ${issueTitle}\n`;
  body += `**Last Checked:** ${timestamp}\n\n`;

  body += `| Check | Status | Details |\n| :--- | :--- | :--- |\n`;
  body += `| 📋 Issue Compliance & Scope | ${securityGatePending ? '⏳ Running' : issueCompliant ? '✅ Passed' : '❌ Failed'} | ${issueCompliant ? (scopeReport ? scopeReport.replace(/\n/g, ' ') : 'Verified') : 'See compliance steps below'} |\n`;
  body += `| 🔬 Malware & Secret Scan | ${securityGatePending ? '⏳ Running' : scanClean ? '✅ Passed' : '❌ Failed'} | ${scanClean ? 'Clean' : 'Security finding below'} |\n`;

  for (const spec of CI_JOBS) {
    const j = (ciResult.allJobs || []).find(job => spec.pattern.test(job.name) && (!spec.exclude || !spec.exclude.test(job.name)));
    const st = !j ? '⏳ Running' : j.status === 'passed' ? '✅ Passed' : j.status === 'failed' ? '❌ Failed' : '⏳ Running';
    body += `| ${spec.label} | ${st} | ${j && j.status === 'failed' ? `Failed: ${j.failedSteps.join(', ') || j.conclusion}` : st} |\n`;
  }
  body += `\n`;

  if (hasFailure) {
    body += `### 🚨 Action Required\n`;
    if (!securityGatePending && !scanClean) body += `${scanReport}\n\n`;
    if (!securityGatePending && !issueCompliant) body += `${issueReason}\n\n`;
    for (const job of ciResult.failedJobs) {
      body += `- **${job.name}**: ${job.recommendation.how} ([logs](${job.url}))\n`;
    }
    body += `\n`;
  } else if (allPassed) {
    body += `> 🚀 **All security, compliance, and CI checks passed!** Ready for maintainer review (@emarkees).\n\n`;
  }

  if (!securityGatePending) {
    body += `\n${encodeGateMeta({
      sha: headSha,
      issueCompliant,
      scanClean,
      issueReason,
      scanReport,
      linkedIssue,
      issueTitle,
      scopeReport,
      trustedRole: trustedRole || '',
    })}`;
  }

  return body;
}

module.exports = {
  MARKER,
  GATE_LABELS,
  isTrustedPR,
  encodeGateMeta,
  decodeGateMeta,
  findStickyComment,
  upsertGateComment,
  syncGateLabels,
  inspectCIForSha,
  renderUnifiedGateComment,
};
