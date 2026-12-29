/**
 * CI Workflow Completion Sync Module — CuraGrant
 * Triggered via `workflow_run` when "CI" finishes.
 */

const {
  isTrustedPR,
  findStickyComment,
  decodeGateMeta,
  upsertGateComment,
  syncGateLabels,
  inspectCIForSha,
  renderUnifiedGateComment,
} = require('./upsert_gate_comment');

async function resolveOpenPRsForRun({ github, owner, repo, run }) {
  const prsByNumber = new Map();

  for (const stub of run.pull_requests || []) {
    try {
      const res = await github.rest.pulls.get({ owner, repo, pull_number: stub.number });
      if (res.data && res.data.state === 'open') {
        prsByNumber.set(res.data.number, res.data);
      }
    } catch {
      // Ignore inaccessible PRs
    }
  }

  if (prsByNumber.size === 0) {
    const listRes = await github.rest.pulls.list({ owner, repo, state: 'open', per_page: 50 });
    for (const pr of listRes.data || []) {
      if (pr.head?.sha === run.head_sha) prsByNumber.set(pr.number, pr);
    }
  }

  return Array.from(prsByNumber.values()).filter(pr => pr.head?.sha === run.head_sha);
}

module.exports = async ({ github, context }) => {
  const run = context.payload.workflow_run;
  if (!run || run.event !== 'pull_request') return;

  const owner = context.repo.owner;
  const repo = context.repo.repo;
  const headSha = run.head_sha;

  const matchingPRs = await resolveOpenPRsForRun({ github, owner, repo, run });
  if (matchingPRs.length === 0) return;

  const ciResult = await inspectCIForSha({ github, owner, repo, headSha });
  const timestamp = new Date().toISOString();

  for (const pr of matchingPRs) {
    const { isTrusted, isDependabot, isReleaseSync } = isTrustedPR({ pr, repoOwner: owner });
    const trustedRole = isTrusted
      ? isDependabot
        ? 'Dependabot'
        : isReleaseSync
        ? 'Release Sync'
        : 'Maintainer'
      : '';

    const existing = await findStickyComment({ github, owner, repo, prNumber: pr.number });
    const meta = decodeGateMeta(existing?.body);
    const hasFreshMeta = meta && meta.sha === headSha;

    const issueCompliant = isTrusted ? true : hasFreshMeta ? Boolean(meta.issueCompliant) : true;
    const scanClean = isTrusted ? true : hasFreshMeta ? Boolean(meta.scanClean) : true;

    const body = renderUnifiedGateComment({
      prNumber: pr.number,
      prAuthor: pr.user.login,
      headSha,
      issueCompliant,
      scanClean,
      issueReason: hasFreshMeta ? meta.issueReason || '' : '',
      scanReport: hasFreshMeta ? meta.scanReport || '' : '',
      linkedIssue: hasFreshMeta ? meta.linkedIssue : '',
      issueTitle: hasFreshMeta ? meta.issueTitle : '',
      scopeReport: hasFreshMeta ? meta.scopeReport : '',
      trustedRole: trustedRole || (hasFreshMeta ? meta.trustedRole : ''),
      ciResult,
      securityGatePending: false,
      timestamp,
    });

    await upsertGateComment({ github, context, prNumber: pr.number, body });

    let targetLabel = 'ci-pending';
    if (!scanClean) targetLabel = 'needs-security-fix';
    else if (!issueCompliant) targetLabel = 'needs-compliance';
    else if (ciResult.state === 'failed') targetLabel = 'needs-ci-fix';
    else if (ciResult.state === 'passed') targetLabel = 'security-passed';

    await syncGateLabels({ github, context, prNumber: pr.number, targetLabel });
  }
};
