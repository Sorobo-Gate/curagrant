/**
 * Issue Compliance and Architectural Scope Verification Module — CuraGrant
 * Validates PR against linked issues, author assignment, issue capacity (max 4),
 * and architectural layer scope integrity.
 */
module.exports = async ({ github, context, core }) => {
  const pr = context.payload.pull_request;
  const prAuthor = pr.user.login;
  const prBody = pr.body || '';
  const prTitle = pr.title || '';
  const branchName = pr.head.ref || '';

  console.log(`Checking PR #${pr.number} by @${prAuthor} (branch: ${branchName})`);

  const isMaintainer =
    prAuthor.toLowerCase() === context.repo.owner.toLowerCase() ||
    prAuthor.toLowerCase() === 'emarkees';
  const isDependabot =
    prAuthor.toLowerCase() === 'dependabot[bot]' || prAuthor.toLowerCase() === 'dependabot';
  const isReleasePR = branchName === 'develop' && pr.base.ref === 'main';

  if (isMaintainer || isReleasePR || isDependabot) {
    const roleName = isDependabot ? 'Dependabot' : isReleasePR ? 'Release Sync' : 'Maintainer';
    console.log(`${roleName} PR verified for @${prAuthor}.`);
    core.setOutput('is_compliant', 'true');
    core.setOutput(
      'linked_issue',
      isDependabot ? 'automated-deps' : isReleasePR ? 'release-sync' : 'maintainer-branch'
    );
    core.setOutput(
      'issue_title',
      isDependabot
        ? 'Dependabot Dependency Update'
        : isReleasePR
        ? 'Release Sync: develop -> main'
        : 'Maintainer Direct Update'
    );
    core.setOutput('issue_layer', 'all');
    core.setOutput('scope_report', `${roleName} PR: verified automated/trusted scope.`);
    core.setOutput('failure_reason', '');
    return;
  }

  const issueNumbers = new Set();

  const multiIssueRegex =
    /(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\s*:?[ \t]*(#[0-9]+(?:[ \t]*(?:,|and|&)[ \t]*#[0-9]+)*)/gi;
  let match;
  while ((match = multiIssueRegex.exec(prBody)) !== null) {
    const nums = match[1].match(/\d+/g);
    if (nums) nums.forEach(n => issueNumbers.add(parseInt(n, 10)));
  }
  while ((match = multiIssueRegex.exec(prTitle)) !== null) {
    const nums = match[1].match(/\d+/g);
    if (nums) nums.forEach(n => issueNumbers.add(parseInt(n, 10)));
  }

  const singleRegex = /(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\s*:?\s*#(\d+)/gi;
  while ((match = singleRegex.exec(prBody)) !== null) {
    issueNumbers.add(parseInt(match[1], 10));
  }
  while ((match = singleRegex.exec(prTitle)) !== null) {
    issueNumbers.add(parseInt(match[1], 10));
  }

  const urlRegex =
    /(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\s*:?\s*https?:\/\/github\.com\/[^/]+\/[^/]+\/issues\/(\d+)/gi;
  while ((match = urlRegex.exec(prBody)) !== null) {
    issueNumbers.add(parseInt(match[1], 10));
  }

  const linkedRegex =
    /Linked\s+Issue[s]?\s*:\s*(?:(?:Closes|Fixes|Resolves)[ \t]*)?(#[0-9]+(?:[ \t]*(?:,|and|&)[ \t]*#[0-9]+)*)/gi;
  while ((match = linkedRegex.exec(prBody)) !== null) {
    const nums = match[1].match(/\d+/g);
    if (nums) nums.forEach(n => issueNumbers.add(parseInt(n, 10)));
  }

  if (issueNumbers.size === 0) {
    const branchWave = branchName.match(/^wave\/(\d+)/);
    if (branchWave) {
      issueNumbers.add(parseInt(branchWave[1], 10));
    } else {
      const branchFeat = branchName.match(/(?:issue|wave)s?[-/](\d+)(?:[-_](\d+))?/i);
      if (branchFeat) {
        if (branchFeat[1]) issueNumbers.add(parseInt(branchFeat[1], 10));
        if (branchFeat[2]) issueNumbers.add(parseInt(branchFeat[2], 10));
      }
    }
  }

  if (issueNumbers.size === 0) {
    core.setOutput('is_compliant', 'false');
    core.setOutput('linked_issue', '');
    core.setOutput(
      'failure_reason',
      '❌ **No linked issue found.**\n' +
        '- **Action required:** Your PR description must reference an approved GitHub issue (e.g. `Closes #1` or `Closes #1, #2`).\n' +
        `- **Where to find issues:** Browse open sprint tasks at https://github.com/${context.repo.owner}/${context.repo.repo}/issues?q=is%3Aissue+is%3Aopen+label%3Adrips-wave\n` +
        '- **Branch naming:** Use a task-type branch prefix (`feat/`, `fix/`, `test/`, `refactor/`, `docs/`).'
    );
    return;
  }

  if (issueNumbers.size > 4) {
    const foundList = Array.from(issueNumbers).map(n => `#${n}`).join(', ');
    core.setOutput('is_compliant', 'false');
    core.setOutput('linked_issue', foundList);
    core.setOutput(
      'failure_reason',
      `❌ **Issue Capacity Exceeded (${issueNumbers.size} issues found: ${foundList}):**\n` +
        '- Contributors may close a **maximum of 4 issues per PR** to maintain review quality and system integrity.'
    );
    return;
  }

  const validIssues = [];
  const verifiedIssueDetails = [];
  const errors = [];
  const allowedLayers = new Set();

  const layerInfo = {
    contracts: { name: 'Smart Contracts', dir: 'contracts/' },
    web: { name: 'Frontend Web App', dir: 'apps/web/' },
    sdk: { name: 'Contract Client SDK', dir: 'packages/contract-client/' },
    api: { name: 'Go Backend API', dir: 'services/api/' },
    docs: { name: 'Documentation & Evidence', dir: 'docs/, evidence/' },
  };

  for (const issueNum of issueNumbers) {
    try {
      const res = await github.rest.issues.get({
        owner: context.repo.owner,
        repo: context.repo.repo,
        issue_number: issueNum,
      });
      const iss = res.data;

      if (iss.pull_request) {
        errors.push(`#${issueNum} is a pull request, not an issue.`);
        continue;
      }
      if (iss.state !== 'open') {
        errors.push(`#${issueNum} is closed. Work cannot be submitted for already closed issues.`);
        continue;
      }

      const assignees = (iss.assignees || []).map(a => a.login.toLowerCase());
      if (!assignees.includes(prAuthor.toLowerCase())) {
        errors.push(
          `#${issueNum} is not assigned to @${prAuthor}. Assigned to: ${
            assignees.length ? assignees.map(a => '@' + a).join(', ') : 'none'
          }.`
        );
        continue;
      }

      validIssues.push(issueNum);
      verifiedIssueDetails.push(iss);

      const issueBody = iss.body || '';
      const issueTitle = iss.title || '';
      const issueLabels = (iss.labels || []).map(l =>
        (typeof l === 'string' ? l : l.name || '').toLowerCase()
      );
      const allText = `${issueTitle} ${issueBody} ${issueLabels.join(' ')}`.toLowerCase();

      let layerDetected = false;
      if (allText.includes('contracts') || allText.includes('contract') || allText.includes('soroban')) {
        allowedLayers.add('contracts');
        layerDetected = true;
      }
      if (allText.includes('web') || allText.includes('frontend') || allText.includes('ui') || allText.includes('portal')) {
        allowedLayers.add('web');
        layerDetected = true;
      }
      if (allText.includes('sdk') || allText.includes('contract-client')) {
        allowedLayers.add('sdk');
        layerDetected = true;
      }
      if (allText.includes('services/api') || allText.includes('backend') || allText.includes('postgres')) {
        allowedLayers.add('api');
        layerDetected = true;
      }
      if (allText.includes('docs/') || allText.includes('evidence/')) {
        allowedLayers.add('docs');
        layerDetected = true;
      }

      if (!layerDetected) {
        allowedLayers.add('all');
      }
    } catch (err) {
      errors.push(`Issue #${issueNum} query failed: ${err.message}`);
    }
  }

  if (errors.length > 0 || validIssues.length !== issueNumbers.size) {
    const listStr = Array.from(issueNumbers).map(n => `#${n}`).join(', ');
    core.setOutput('is_compliant', 'false');
    core.setOutput('linked_issue', listStr);
    core.setOutput(
      'failure_reason',
      `❌ **Issue verification failed for [${listStr}]:**\n` +
        errors.map(e => `- ${e}`).join('\n') +
        '\n\n- **Action required:** Comment on the issue to request assignment from maintainer @emarkees before submitting a PR.'
    );
    return;
  }

  const prFiles = await github.paginate(github.rest.pulls.listFiles, {
    owner: context.repo.owner,
    repo: context.repo.repo,
    pull_number: pr.number,
    per_page: 100,
  });

  const changedPaths = prFiles.map(f => f.filename);
  const forbiddenFiles = [];
  const outOfScopeFiles = [];

  for (const path of changedPaths) {
    if (path.startsWith('.github/') || path.startsWith('scripts/ci/')) {
      forbiddenFiles.push(path);
      continue;
    }

    if (allowedLayers.has('all')) {
      continue;
    }

    let inScope = false;
    if (path.startsWith('evidence/') || path.endsWith('.md')) {
      inScope = true;
    } else if (allowedLayers.has('contracts') && path.startsWith('contracts/')) {
      inScope = true;
    } else if (allowedLayers.has('web') && path.startsWith('apps/web/')) {
      inScope = true;
    } else if (allowedLayers.has('sdk') && path.startsWith('packages/contract-client/')) {
      inScope = true;
    } else if (allowedLayers.has('api') && path.startsWith('services/api/')) {
      inScope = true;
    } else if (allowedLayers.has('docs') && path.startsWith('docs/')) {
      inScope = true;
    }

    if (!inScope) {
      outOfScopeFiles.push(path);
    }
  }

  if (forbiddenFiles.length > 0) {
    core.setOutput('is_compliant', 'false');
    core.setOutput('linked_issue', validIssues.map(n => `#${n}`).join(', '));
    core.setOutput(
      'failure_reason',
      `🚨 **Unauthorized Infrastructure Changes:**\n` +
        `Contributors may not modify CI workflows or security scripts:\n` +
        forbiddenFiles.map(f => `- \`${f}\``).join('\n')
    );
    return;
  }

  if (outOfScopeFiles.length > 0) {
    const allowedDisplay = Array.from(allowedLayers)
      .map(l => (layerInfo[l] ? `\`${layerInfo[l].dir}\` (${layerInfo[l].name})` : `\`${l}\``))
      .join(' or ');

    const fileList = outOfScopeFiles.slice(0, 15).map(f => `- \`${f}\``).join('\n');
    const quoteList = outOfScopeFiles.slice(0, 10).map(f => `"${f}"`).join(' ');

    core.setOutput('is_compliant', 'false');
    core.setOutput('linked_issue', validIssues.map(n => `#${n}`).join(', '));
    core.setOutput(
      'failure_reason',
      `⚠️ **Scope Violation: Files Modified Outside Assigned Architectural Layer**\n\n` +
        `Authorized layer(s): ${allowedDisplay} (plus \`evidence/\` and \`.md\` docs)\n\n` +
        `Out-of-scope files:\n${fileList}\n\n` +
        `Run: \`git checkout origin/develop -- ${quoteList}\`, commit, and push.`
    );
    return;
  }

  const layerList = Array.from(allowedLayers).join(', ');
  const scopeReport =
    `Verified **${validIssues.length}** issue(s): ${validIssues.map(n => '#' + n).join(', ')}.\n` +
    `- **Authorized Architecture Layer(s):** \`${layerList}\`\n` +
    `- **Total Changed Files:** ${changedPaths.length}`;

  core.setOutput('is_compliant', 'true');
  core.setOutput('linked_issue', validIssues.map(n => `#${n}`).join(', '));
  core.setOutput(
    'issue_title',
    verifiedIssueDetails.map(iss => `#${iss.number}: ${iss.title}`).join(' | ')
  );
  core.setOutput('issue_layer', layerList);
  core.setOutput('scope_report', scopeReport);
  core.setOutput('failure_reason', '');
};
