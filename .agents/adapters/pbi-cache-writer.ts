/**
 * PBI Cache Writer — converts Issue objects to .context/PBI/ markdown files
 *
 * Writes canonical markdown cache for test-documentation, regression-testing,
 * and other skills that read issue details without hitting the TMS on every access.
 */

import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import type { Issue } from '../config/adapter.interface.js';

export interface PBICacheOptions {
  contextRoot: string; // .context/ directory path
  tmsProvider: string; // 'jira-native' | 'jira-xray' | 'notion' | 'azure-devops'
}

/**
 * Generate epic slug from epic name/key (max 5 words, kebab-case)
 */
function slugify(text: string, maxWords = 5): string {
  return text
    .toLowerCase()
    .split(/\s+/)
    .slice(0, maxWords)
    .join('-')
    .replace(/[^a-z0-9-]/g, '')
    .slice(0, 50);
}

/**
 * Write Issue to .context/PBI/epics/EPIC-{KEY}-{slug}/stories/STORY-{KEY}-{slug}/*.md
 */
export function writePBICache(issue: Issue, options: PBICacheOptions): void {
  const { contextRoot, tmsProvider } = options;

  // Extract epic from issue (assume it's in a custom field or metadata)
  // For now, use a default epic or extract from issue.fields if available
  const epicKey = (issue.fields?.epic as { key?: string })?.key || 'DEFAULT';
  const epicTitle = (issue.fields?.epic as { name?: string })?.name || 'Uncategorized';
  const epicSlug = slugify(epicTitle);

  // Build directory structure
  const pbiDir = join(
    contextRoot,
    'PBI',
    'epics',
    `EPIC-${epicKey}-${epicSlug}`,
    'stories',
    `STORY-${issue.key}-${slugify(issue.title)}`
  );

  // Ensure directory exists
  mkdirSync(pbiDir, { recursive: true });

  // Write story.md (main issue file)
  const storyMd = formatStoryMarkdown(issue, tmsProvider);
  writeFileSync(join(pbiDir, 'story.md'), storyMd, 'utf8');

  // Write acceptance-criteria.md
  const acMd = formatAcceptanceCriteria(issue);
  if (acMd) {
    writeFileSync(join(pbiDir, 'acceptance-criteria.md'), acMd, 'utf8');
  }

  // Write acceptance-test-plan.md
  const atpMd = formatAcceptanceTestPlan(issue);
  if (atpMd) {
    writeFileSync(join(pbiDir, 'acceptance-test-plan.md'), atpMd, 'utf8');
  }

  // Write acceptance-test-results.md (if ATR exists)
  const atrMd = formatAcceptanceTestResults(issue);
  if (atrMd) {
    writeFileSync(join(pbiDir, 'acceptance-test-results.md'), atrMd, 'utf8');
  }

  // Write comments.md (if comments exist)
  const commentsMd = formatComments(issue);
  if (commentsMd) {
    writeFileSync(join(pbiDir, 'comments.md'), commentsMd, 'utf8');
  }
}

/**
 * Format Issue as story.md (main issue record)
 */
function formatStoryMarkdown(issue: Issue, tmsProvider: string): string {
  const lines = [
    `# ${issue.title}`,
    '',
    `**Key**: ${issue.key}`,
    `**Type**: ${issue.type}`,
    `**Status**: ${issue.status}`,
    `**Provider**: ${tmsProvider}`,
    `**Created**: ${issue.createdAt?.toISOString() ?? 'N/A'}`,
    `**Updated**: ${issue.updatedAt?.toISOString() ?? 'N/A'}`,
    '',
  ];

  if (issue.description) {
    lines.push('## Description', '', issue.description, '');
  }

  if (issue.fields?.priority) {
    lines.push(`**Priority**: ${issue.fields.priority}`, '');
  }

  if (issue.fields?.assignee) {
    lines.push(`**Assignee**: ${issue.fields.assignee}`, '');
  }

  lines.push(
    '---',
    '_This is a read-only cache generated from the TMS._',
    `_Last synced: ${new Date().toISOString()}_`
  );

  return lines.join('\n');
}

/**
 * Format acceptance criteria from issue
 */
function formatAcceptanceCriteria(issue: Issue): string | null {
  // Look for AC in custom fields (varies by TMS)
  const ac = (issue.fields?.acceptance_criteria || issue.fields?.['Acceptance Criteria']) as string;

  if (!ac) {
    return null;
  }

  return [
    '# Acceptance Criteria',
    '',
    ac,
    '',
    '---',
    '_This is a read-only cache._'
  ].join('\n');
}

/**
 * Format acceptance test plan from issue
 */
function formatAcceptanceTestPlan(issue: Issue): string | null {
  const atp = (issue.fields?.acceptance_test_plan || issue.fields?.['Acceptance Test Plan']) as string;

  if (!atp) {
    return null;
  }

  return [
    '# Acceptance Test Plan',
    '',
    atp,
    '',
    '---',
    '_This is a read-only cache._'
  ].join('\n');
}

/**
 * Format acceptance test results from issue
 */
function formatAcceptanceTestResults(issue: Issue): string | null {
  const atr = (issue.fields?.acceptance_test_results || issue.fields?.['Acceptance Test Results']) as string;

  if (!atr) {
    return null;
  }

  return [
    '# Acceptance Test Results',
    '',
    atr,
    '',
    '---',
    '_This is a read-only cache._'
  ].join('\n');
}

/**
 * Format comments from issue
 */
function formatComments(issue: Issue): string | null {
  // Comments are typically stored in issue.fields.comment or similar
  const comments = (issue.fields?.comment as { comments?: Array<{ author: string; body: string; created: string }> })?.comments;

  if (!comments || comments.length === 0) {
    return null;
  }

  const lines = ['# Comments', ''];

  for (const comment of comments) {
    lines.push(
      `## ${comment.author || 'Unknown'} · ${comment.created}`,
      '',
      comment.body,
      ''
    );
  }

  lines.push('---', '_This is a read-only cache._');
  return lines.join('\n');
}
