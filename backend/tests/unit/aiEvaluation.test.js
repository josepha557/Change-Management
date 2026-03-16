/**
 * Unit Tests — AI Evaluation Service
 *
 * Tests the rule-based fallback evaluator (no API key needed).
 * Covers risk rating logic, trigger detection, follow-up question generation,
 * and the follow-up answer evaluation heuristics.
 */

// Set env before requiring module
process.env.JWT_SECRET = 'test-secret';
process.env.ANTHROPIC_API_KEY = '';
process.env.USER_IMPACT_THRESHOLD = '50';

const { performInitialEvaluation, performFollowUpEvaluation } = require('../../src/services/aiEvaluation');

// ── Helpers ──────────────────────────────────────────────────────────────────

function makeChange(overrides = {}) {
  return {
    title: 'Test Change',
    changeType: 'infrastructure',
    team: 'Infrastructure',
    justification: 'Testing purposes',
    scheduledStart: '2026-03-22T02:00:00Z', // Sunday 2 AM — outside business hours
    scheduledEnd: '2026-03-22T04:00:00Z',
    estimatedImpactedUsers: 10,
    hasRollbackPlan: true,
    rollbackDescription: 'Revert config changes',
    customSystems: [],
    ...overrides,
  };
}

function makeSystem(overrides = {}) {
  return {
    name: 'Test System',
    criticality: 'standard',
    userCount: 100,
    category: 'infrastructure',
    dependencies: [],
    ...overrides,
  };
}

// ── Initial Evaluation Tests ─────────────────────────────────────────────────

describe('performInitialEvaluation (fallback)', () => {
  test('returns LOW risk for non-critical system, low impact, off-hours, with rollback', async () => {
    const change = makeChange();
    const systems = [makeSystem()];

    const result = await performInitialEvaluation(change, systems);

    expect(result.riskRating).toBe('low');
    expect(result.approvalPathRecommendation).toBe('manager_only');
    expect(result.needsFollowUp).toBe(false);
    expect(result.followUpQuestions).toEqual([]);
    expect(result.mitigationSteps).toBeDefined();
    expect(result.riskSummary).toContain('LOW');
  });

  test('returns MEDIUM risk for critical system alone', async () => {
    const change = makeChange();
    const systems = [makeSystem({ criticality: 'critical' })];

    const result = await performInitialEvaluation(change, systems);

    expect(result.riskRating).toBe('medium');
    expect(result.approvalPathRecommendation).toBe('manager_documented');
    expect(result.needsFollowUp).toBe(true);
    expect(result.followUpQuestions.length).toBeGreaterThan(0);
    expect(result.followUpQuestions.length).toBeLessThanOrEqual(3);
  });

  test('returns MEDIUM risk for high user impact alone', async () => {
    const change = makeChange({ estimatedImpactedUsers: 100 });
    const systems = [makeSystem()];

    const result = await performInitialEvaluation(change, systems);

    expect(result.riskRating).toBe('medium');
    expect(result.approvalPathRecommendation).toBe('manager_documented');
    expect(result.needsFollowUp).toBe(true);
  });

  test('returns MEDIUM risk for security testing', async () => {
    const change = makeChange({ changeType: 'security_testing' });
    const systems = [makeSystem()];

    const result = await performInitialEvaluation(change, systems);

    expect(result.riskRating).toBe('medium');
    expect(result.needsFollowUp).toBe(true);
    expect(result.followUpQuestions.some(q => q.toLowerCase().includes('scope') || q.toLowerCase().includes('security'))).toBe(true);
  });

  test('returns HIGH risk for critical system + high user impact', async () => {
    const change = makeChange({ estimatedImpactedUsers: 200 });
    const systems = [makeSystem({ criticality: 'critical' })];

    const result = await performInitialEvaluation(change, systems);

    expect(result.riskRating).toBe('high');
    expect(result.approvalPathRecommendation).toBe('cab_review');
    expect(result.needsFollowUp).toBe(true);
  });

  test('returns HIGH risk for critical system + no rollback plan', async () => {
    const change = makeChange({ hasRollbackPlan: false });
    const systems = [makeSystem({ criticality: 'critical' })];

    const result = await performInitialEvaluation(change, systems);

    expect(result.riskRating).toBe('high');
    expect(result.approvalPathRecommendation).toBe('cab_review');
    expect(result.mitigationSteps).toEqual(
      expect.arrayContaining([expect.stringContaining('rollback')])
    );
  });

  test('returns HIGH risk when 3+ risk factors combine', async () => {
    const change = makeChange({
      estimatedImpactedUsers: 200,
      hasRollbackPlan: false,
      scheduledStart: '2026-03-18T10:00:00Z', // Wednesday 10 AM — business hours
    });
    const systems = [makeSystem({ criticality: 'critical' })];

    const result = await performInitialEvaluation(change, systems);

    expect(result.riskRating).toBe('high');
    expect(result.approvalPathRecommendation).toBe('cab_review');
  });

  test('recommends rescheduling when during business hours and not low risk', async () => {
    const change = makeChange({
      scheduledStart: '2026-03-18T10:00:00Z', // Wednesday 10 AM
      estimatedImpactedUsers: 100,
    });
    const systems = [makeSystem()];

    const result = await performInitialEvaluation(change, systems);

    expect(result.windowRecommendation).toBeTruthy();
    expect(result.windowRecommendation).toContain('business hours');
  });

  test('no window recommendation for low risk during business hours', async () => {
    const change = makeChange({
      scheduledStart: '2026-03-18T10:00:00Z',
    });
    const systems = [makeSystem()];

    const result = await performInitialEvaluation(change, systems);

    // Low risk doesn't get a window recommendation even during biz hours
    expect(result.riskRating).toBe('low');
    expect(result.windowRecommendation).toBeNull();
  });

  test('handles empty systems array', async () => {
    const change = makeChange();
    const result = await performInitialEvaluation(change, []);

    expect(result.riskRating).toBe('low');
    expect(result.needsFollowUp).toBe(false);
  });

  test('caps follow-up questions at 3', async () => {
    const change = makeChange({
      changeType: 'security_testing',
      estimatedImpactedUsers: 200,
    });
    const systems = [makeSystem({ criticality: 'critical' })];

    const result = await performInitialEvaluation(change, systems);

    expect(result.followUpQuestions.length).toBeLessThanOrEqual(3);
  });

  test('includes security-specific mitigation for security_testing type', async () => {
    const change = makeChange({ changeType: 'security_testing' });
    const systems = [makeSystem()];

    const result = await performInitialEvaluation(change, systems);

    expect(result.mitigationSteps.some(s => s.toLowerCase().includes('soc') || s.toLowerCase().includes('security'))).toBe(true);
  });
});

// ── Follow-Up Evaluation Tests ───────────────────────────────────────────────

describe('performFollowUpEvaluation (fallback)', () => {
  test('reduces HIGH to MEDIUM when positive signals in answers', async () => {
    const change = makeChange({ estimatedImpactedUsers: 200 });
    const systems = [makeSystem({ criticality: 'critical' })];

    const previousEval = {
      riskRating: 'high',
      riskSummary: 'High risk due to critical system',
      followUpQuestions: ['Have you tested this?', 'Any dependencies?'],
      mitigationSteps: ['Test first'],
    };

    const answers = ['Yes, tested and verified on staging', 'No dependent systems affected, confirmed'];

    const result = await performFollowUpEvaluation(change, systems, previousEval, answers);

    expect(result.riskRating).toBe('medium');
    expect(result.riskSummary).toContain('adjusted');
    expect(result.needsFollowUp).toBe(false);
    expect(result.followUpQuestions).toEqual([]);
  });

  test('reduces MEDIUM to LOW when positive signals in answers', async () => {
    const change = makeChange();
    const systems = [makeSystem({ criticality: 'critical' })];

    const previousEval = {
      riskRating: 'medium',
      riskSummary: 'Medium risk',
      followUpQuestions: ['Have you tested?'],
      mitigationSteps: ['Test first'],
    };

    const answers = ['Yes, tested and verified in staging environment'];

    const result = await performFollowUpEvaluation(change, systems, previousEval, answers);

    expect(result.riskRating).toBe('low');
    expect(result.approvalPathRecommendation).toBe('manager_only');
  });

  test('maintains risk level when no positive signals', async () => {
    const change = makeChange();
    const systems = [makeSystem({ criticality: 'critical' })];

    const previousEval = {
      riskRating: 'high',
      riskSummary: 'High risk',
      followUpQuestions: ['Any preparation?'],
      mitigationSteps: ['Prepare more'],
    };

    const answers = ['No, we have not done any preparation yet'];

    const result = await performFollowUpEvaluation(change, systems, previousEval, answers);

    expect(result.riskRating).toBe('high');
    expect(result.riskSummary).toContain('maintained');
  });

  test('maps risk rating to correct approval path', async () => {
    const change = makeChange();
    const systems = [makeSystem()];

    const previousEval = {
      riskRating: 'medium',
      riskSummary: 'Medium risk',
      followUpQuestions: ['Question?'],
      mitigationSteps: [],
    };

    // No positive signals — stay at medium
    const result = await performFollowUpEvaluation(change, systems, previousEval, ['unclear']);

    expect(result.approvalPathRecommendation).toBe('manager_documented');
  });

  test('preserves mitigation steps from previous evaluation', async () => {
    const change = makeChange();
    const systems = [makeSystem()];

    const mitigationSteps = ['Step A', 'Step B', 'Step C'];
    const previousEval = {
      riskRating: 'medium',
      riskSummary: 'Medium risk',
      followUpQuestions: ['Question?'],
      mitigationSteps,
    };

    const result = await performFollowUpEvaluation(change, systems, previousEval, ['answer']);

    expect(result.mitigationSteps).toEqual(mitigationSteps);
  });
});
