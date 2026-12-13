import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, realpath, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { automaticTeam, buildPresetPlan, readyByDependencyDepth } from '../dist/server/team-plan.js';
import { skills as bundledSkills } from '../dist/server/skills.js';
import { isDreamTeamPreset, parseVerdictFromRun } from '../dist/shared/verdict.js';
import { createMockModelServer } from './helpers/mock-model-server.mjs';
import { createShiftClient } from './helpers/shift-client.mjs';

test('dream-team: all 3 presets build 4-seat 2-wave read-only DAGs backed by bundled skills', () => {
  const bundledIds = new Set(bundledSkills.map((s) => s.id));
  const specs = [
    { preset: 'roast-code', finalId: 'verdict_judge', wave1: ['product_critic', 'arch_critic', 'tdd_critic'] },
    { preset: 'yc-pitch', finalId: 'investment_committee', wave1: ['yc_partner', 'skeptic_vc', 'growth_lead'] },
    { preset: 'content-studio', finalId: 'showrunner', wave1: ['hook_director', 'title_growth', 'viewer_critic'] },
  ];

  for (const spec of specs) {
    assert.equal(isDreamTeamPreset(spec.preset), true);
    const parsed = automaticTeam.parse({
      id: randomUUID(),
      goal: `Test ${spec.preset} goal`,
      automatic: true,
      preset: spec.preset,
      selection: { connectionId: 'deepseek', model: 'deepseek-flash' },
      mode: 'ask',
      workspacePath: null,
    });
    assert.equal(parsed.preset, spec.preset);

    const plan = buildPresetPlan(spec.preset, parsed.goal, { connectionId: 'deepseek', model: 'deepseek-flash' });
    assert.equal(plan.workers.length, 4);
    assert.equal(plan.tasks.length, 4);
    assert.equal(plan.finalArtifactTaskId, spec.finalId);
    assert.ok(plan.tasks.every((t) => t.access === 'read'));
    assert.equal(new Set(plan.workers.map((w) => w.avatarSeed)).size, 4, `${spec.preset} needs 4 unique pixel avatar seeds`);

    for (const w of plan.workers) {
      if (w.skillId) {
        assert.ok(bundledIds.has(w.skillId), `Expected bundled skill ${w.skillId} for ${spec.preset}`);
      }
    }

    const wave1 = readyByDependencyDepth(plan.tasks);
    assert.deepEqual(new Set(wave1.map((t) => t.id)), new Set(spec.wave1));
    for (const t of wave1) t.status = 'completed';

    const wave2 = readyByDependencyDepth(plan.tasks);
    assert.deepEqual(wave2.map((t) => t.id), [spec.finalId]);
  }
});

test('verdict: parseVerdictFromRun extracts structured SHIFT_VERDICT_JSON and falls back gracefully on plain prose', () => {
  const plan = buildPresetPlan('yc-pitch', 'Build a pixel AI dream team studio', {
    connectionId: 'mock',
    model: 'mock-flash',
  });

  // Populate Wave 1 + Wave 2 structured JSON output
  plan.tasks[0].status = 'completed';
  plan.tasks[0].attempts.push({
    connectionId: 'mock',
    model: 'mock-flash',
    sessionId: randomUUID(),
    turnId: 't1',
    startedAt: 1,
    endedAt: 2,
    status: 'completed',
    error: null,
    result: 'Strong visual wedge, ship the roast card first. 8/10',
    usage: null,
  });
  plan.tasks[1].status = 'completed';
  plan.tasks[1].attempts.push({
    connectionId: 'mock',
    model: 'mock-flash',
    sessionId: randomUUID(),
    turnId: 't2',
    startedAt: 1,
    endedAt: 2,
    status: 'completed',
    error: null,
    result: 'Distribution is the real bottleneck. 6.5/10',
    usage: null,
  });
  plan.tasks[2].status = 'completed';
  plan.tasks[2].attempts.push({
    connectionId: 'mock',
    model: 'mock-flash',
    sessionId: randomUUID(),
    turnId: 't3',
    startedAt: 1,
    endedAt: 2,
    status: 'completed',
    error: null,
    result: 'Make the exported PNG viral. 7.5/10',
    usage: null,
  });

  const structuredJson = JSON.stringify({
    verdict: 'ADMITTED',
    tone: 'pass',
    score: 8.2,
    headline: 'A viral wedge disguised as a serious local agent workbench.',
    summary: 'Sharp visual hook paired with real execution underneath. Double down on 60-second time-to-wow.',
    critics: [
      { id: 'yc_partner', score: 8.5, quote: 'Pixel Office + Roast Card is a genuine 10x demo hook.' },
      { id: 'skeptic_vc', score: 7.4, quote: 'Win on shareable artifacts, never compete on generic chat UI.' },
      { id: 'growth_lead', score: 8.6, quote: 'Every exported PNG is a free GitHub billboard.' },
    ],
    findings: [
      'Ship 1-click starter cards right on the welcome screen.',
      'Ensure zero-Git ideas work cleanly out of the box.',
      'Connect Roast output directly to 1-click MVP generation.',
    ],
    shipPrompt: 'Build the rewritten interactive landing page fixing all 3 points.',
  });

  plan.tasks[3].status = 'completed';
  plan.tasks[3].attempts.push({
    connectionId: 'mock',
    model: 'mock-flash',
    sessionId: randomUUID(),
    turnId: 't4',
    startedAt: 2,
    endedAt: 3,
    status: 'completed',
    error: null,
    result: `\`\`\`json\n${structuredJson}\n\`\`\`\n\n## Final IC Notes\nProceed immediately.`,
    usage: null,
  });

  const parsed = parseVerdictFromRun({
    goal: 'Build a pixel AI dream team studio',
    preset: 'yc-pitch',
    status: 'completed',
    workers: plan.workers,
    tasks: plan.tasks,
    finalArtifactTaskId: plan.finalArtifactTaskId,
  });

  assert.ok(parsed);
  assert.equal(parsed.structured, true);
  assert.equal(parsed.verdict, 'ADMITTED');
  assert.equal(parsed.tone, 'pass');
  assert.equal(parsed.score, 8.2);
  assert.equal(parsed.critics.length, 3);
  assert.equal(parsed.critics[0].avatarSeed, 'shift-garry-gstack');
  assert.equal(parsed.findings.length, 3);
  assert.match(parsed.cleanMarkdown, /Final IC Notes/);
  assert.ok(!parsed.cleanMarkdown.includes('"shipPrompt"'));

  // Fallback test: plain prose without JSON block still produces a full VerdictData
  plan.tasks[3].attempts[0].result = [
    '# Pitch Committee Summary',
    'Overall rating: 5.5/10 — interesting angle but weak pricing.',
    '- Sharpen the first 10 seconds of onboarding.',
    '- Add concrete proof with real benchmark numbers.',
    '- Remove unnecessary configuration steps.',
  ].join('\n');

  const fallback = parseVerdictFromRun({
    goal: 'Build a pixel AI dream team studio',
    preset: 'yc-pitch',
    status: 'completed',
    workers: plan.workers,
    tasks: plan.tasks,
    finalArtifactTaskId: plan.finalArtifactTaskId,
  });

  assert.ok(fallback);
  assert.equal(fallback.structured, false);
  assert.equal(fallback.score, 5.5);
  assert.equal(fallback.verdict, 'WAITLIST');
  assert.equal(fallback.tone, 'warn');
  assert.equal(fallback.critics.length, 3);
  assert.ok(fallback.findings.length >= 2);
  assert.ok(fallback.shipPrompt.length > 20);
});

test('e2e: yc-pitch Dream Team runs cleanly without any Git workspace and delivers parseable Verdict Card', async (t) => {
  const dataDir = await realpath(await mkdtemp(path.join(os.tmpdir(), 'shift-dream-team-')));
  const mock = await createMockModelServer({ models: ['mock-flash'] });
  const client = await createShiftClient({ dataDir });
  t.after(async () => {
    await client.close();
    await mock.close();
    await rm(dataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  });

  const conn = await client.addApiConnection({
    label: 'Mock Dream Team',
    baseUrl: mock.baseUrl,
    model: 'mock-flash',
  });

  mock.when(
    (req) => req.lastUserText.includes('投委会终审') || req.lastUserText.includes('ADMITTED | WAITLIST | REJECTED'),
    async () => ({
      text: [
        '```json',
        JSON.stringify({
          verdict: 'WAITLIST',
          tone: 'warn',
          score: 6.8,
          headline: 'Clever idea, but you need a sharper 10-second hook.',
          summary: 'Users love pixel studios, yet they will bounce unless the first result lands in 30 seconds.',
          critics: [
            { id: 'yc_partner', score: 7.2, quote: 'Good wedge — kill the onboarding wall.' },
            { id: 'skeptic_vc', score: 6.0, quote: 'Prove why users come back on day 7.' },
            { id: 'growth_lead', score: 7.2, quote: 'Make the Verdict PNG irresistible to post on X.' },
          ],
          findings: [
            'Put 1-click starter cards directly on the landing screen.',
            'Show live pixel desk animation immediately upon submit.',
          ],
          shipPrompt: 'Build an interactive HTML landing page showcasing the Pixel Office and Verdict PNG flow.',
        }),
        '```',
        '',
        '### Committee Memo',
        'Tighten the wedge and ship this week.',
      ].join('\n'),
    }),
  );

  mock.when(
    () => true,
    async () => ({ text: 'Candid specialist review complete. 7/10 — tighten positioning.' }),
  );

  const runId = randomUUID();
  const created = await client.postJson('/api/teams', {
    id: runId,
    goal: 'Evaluate my AI pixel studio startup pitch',
    automatic: true,
    preset: 'yc-pitch',
    selection: { connectionId: conn.id, model: 'mock-flash' },
    mode: 'ask',
    workspacePath: null,
  });

  assert.equal(created.preset, 'yc-pitch');
  assert.equal(created.workspacePath, null);
  assert.equal(created.workers.length, 4);

  const finalRun = await client.waitForTeamStatus(runId, ['completed', 'failed', 'cancelled'], 15000);
  assert.equal(finalRun.status, 'completed', `Expected completed run, got ${finalRun.status}`);
  assert.ok(finalRun.tasks.every((task) => task.status === 'completed'));

  const verdict = parseVerdictFromRun(finalRun);
  assert.ok(verdict);
  assert.equal(verdict.structured, true);
  assert.equal(verdict.verdict, 'WAITLIST');
  assert.equal(verdict.score, 6.8);
  assert.equal(verdict.critics.length, 3);
  assert.match(verdict.shipPrompt, /HTML landing page/);

  // Verify TeamSummary exposes preset cleanly
  const state = await client.getJson('/api/state');
  const summary = state.teams.find((item) => item.id === runId);
  assert.ok(summary);
  assert.equal(summary.preset, 'yc-pitch');
});
