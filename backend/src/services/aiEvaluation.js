const Anthropic = require('@anthropic-ai/sdk');

const IMPACT_THRESHOLD = parseInt(process.env.USER_IMPACT_THRESHOLD || '50', 10);

function buildSystemContext(systems) {
  if (!systems || systems.length === 0) return 'No predefined systems selected.';
  return systems.map(s =>
    `- ${s.name} (Criticality: ${s.criticality}, Users: ${s.userCount}, Category: ${s.category}, Dependencies: ${s.dependencies?.join(', ') || 'none'})`
  ).join('\n');
}

function detectTriggers(changeRequest, systems) {
  const triggers = [];
  const hasCriticalSystem = systems.some(s => s.criticality === 'critical');
  const highUserImpact = changeRequest.estimatedImpactedUsers >= IMPACT_THRESHOLD;
  const isSecurityTesting = changeRequest.changeType === 'security_testing';

  if (hasCriticalSystem) triggers.push('critical_system');
  if (highUserImpact) triggers.push('high_user_impact');
  if (isSecurityTesting) triggers.push('security_testing');

  return triggers;
}

function isBusinessHours(date) {
  const d = new Date(date);
  const day = d.getDay();
  const hour = d.getHours();
  return day >= 1 && day <= 5 && hour >= 8 && hour < 18;
}

async function performInitialEvaluation(changeRequest, systems) {
  const triggers = detectTriggers(changeRequest, systems);
  const needsFollowUp = triggers.length > 0;
  const duringBusinessHours = isBusinessHours(changeRequest.scheduledStart);

  const systemContext = buildSystemContext(systems);

  const prompt = `You are an IT Change Management risk evaluation AI. Analyze this change request and provide a risk assessment.

CHANGE REQUEST:
- Title: ${changeRequest.title}
- Type: ${changeRequest.changeType}
- Team: ${changeRequest.team}
- Business Justification: ${changeRequest.justification}
- Scheduled Window: ${changeRequest.scheduledStart} to ${changeRequest.scheduledEnd}
- During Business Hours: ${duringBusinessHours ? 'YES' : 'NO'}
- Estimated Users Impacted: ${changeRequest.estimatedImpactedUsers}
- Has Rollback Plan: ${changeRequest.hasRollbackPlan ? 'YES' : 'NO'}
${changeRequest.hasRollbackPlan ? `- Rollback Plan: ${changeRequest.rollbackDescription}` : ''}
${changeRequest.customSystems?.length ? `- Custom Systems: ${changeRequest.customSystems.join(', ')}` : ''}

SYSTEMS FROM REGISTRY:
${systemContext}

RISK RATING CRITERIA:
- LOW: Non-critical systems, small user impact (<${IMPACT_THRESHOLD}), rollback plan in place, outside business hours
- MEDIUM: Moderate user impact or important (but not critical) systems, some risk factors present
- HIGH: Critical systems, high user impact, during business hours, missing rollback plan, or multiple risk factors combined

${needsFollowUp ? `DETECTED RISK TRIGGERS: ${triggers.join(', ')}
Generate up to 3 targeted follow-up questions based on the triggers detected. Questions should help clarify the actual risk level.` : 'No significant risk triggers detected. Provide the final evaluation without follow-up questions.'}

Respond in this exact JSON format:
{
  "riskRating": "low" | "medium" | "high",
  "riskSummary": "Plain-language explanation of the risk rating, citing specific factors",
  "approvalPathRecommendation": "manager_only" | "manager_documented" | "cab_review",
  "mitigationSteps": ["Step 1", "Step 2", ...],
  "windowRecommendation": "Recommendation about the maintenance window, or null if the window is fine",
  "followUpQuestions": ["Question 1", ...] or [],
  "needsFollowUp": true | false
}`;

  const apiKey = process.env.ANTHROPIC_API_KEY;

  // If no API key, use rule-based fallback
  if (!apiKey || apiKey === 'your-anthropic-api-key') {
    return generateFallbackEvaluation(changeRequest, systems, triggers, duringBusinessHours);
  }

  try {
    const client = new Anthropic({ apiKey });
    const message = await client.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1024,
      messages: [{ role: 'user', content: prompt }],
    });

    const text = message.content[0].text;
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('Failed to parse AI response');
    return JSON.parse(jsonMatch[0]);
  } catch (err) {
    console.error('AI evaluation error, using fallback:', err.message);
    return generateFallbackEvaluation(changeRequest, systems, triggers, duringBusinessHours);
  }
}

async function performFollowUpEvaluation(changeRequest, systems, previousEvaluation, followUpAnswers) {
  const duringBusinessHours = isBusinessHours(changeRequest.scheduledStart);
  const systemContext = buildSystemContext(systems);

  const qaContext = previousEvaluation.followUpQuestions.map((q, i) =>
    `Q: ${q}\nA: ${followUpAnswers[i] || 'No answer provided'}`
  ).join('\n\n');

  const prompt = `You are an IT Change Management risk evaluation AI. You previously asked follow-up questions about a change request. Now incorporate the answers into your final risk assessment.

CHANGE REQUEST:
- Title: ${changeRequest.title}
- Type: ${changeRequest.changeType}
- Team: ${changeRequest.team}
- Business Justification: ${changeRequest.justification}
- Scheduled Window: ${changeRequest.scheduledStart} to ${changeRequest.scheduledEnd}
- During Business Hours: ${duringBusinessHours ? 'YES' : 'NO'}
- Estimated Users Impacted: ${changeRequest.estimatedImpactedUsers}
- Has Rollback Plan: ${changeRequest.hasRollbackPlan ? 'YES' : 'NO'}
${changeRequest.hasRollbackPlan ? `- Rollback Plan: ${changeRequest.rollbackDescription}` : ''}

SYSTEMS FROM REGISTRY:
${systemContext}

PREVIOUS RISK ASSESSMENT:
- Rating: ${previousEvaluation.riskRating}
- Summary: ${previousEvaluation.riskSummary}

FOLLOW-UP Q&A:
${qaContext}

Based on the follow-up answers, provide your FINAL risk assessment. The answers may increase, decrease, or maintain the risk level.

Respond in this exact JSON format:
{
  "riskRating": "low" | "medium" | "high",
  "riskSummary": "Updated plain-language explanation incorporating follow-up answers",
  "approvalPathRecommendation": "manager_only" | "manager_documented" | "cab_review",
  "mitigationSteps": ["Step 1", "Step 2", ...],
  "windowRecommendation": "Recommendation about the maintenance window, or null if the window is fine",
  "followUpQuestions": [],
  "needsFollowUp": false
}`;

  const apiKey = process.env.ANTHROPIC_API_KEY;

  if (!apiKey || apiKey === 'your-anthropic-api-key') {
    return generateFallbackFollowUpEvaluation(changeRequest, systems, previousEvaluation, followUpAnswers, duringBusinessHours);
  }

  try {
    const client = new Anthropic({ apiKey });
    const message = await client.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1024,
      messages: [{ role: 'user', content: prompt }],
    });

    const text = message.content[0].text;
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('Failed to parse AI response');
    return JSON.parse(jsonMatch[0]);
  } catch (err) {
    console.error('AI follow-up evaluation error, using fallback:', err.message);
    return generateFallbackFollowUpEvaluation(changeRequest, systems, previousEvaluation, followUpAnswers, duringBusinessHours);
  }
}

// Rule-based fallback when no API key is configured
function generateFallbackEvaluation(changeRequest, systems, triggers, duringBusinessHours) {
  const hasCritical = triggers.includes('critical_system');
  const highImpact = triggers.includes('high_user_impact');
  const isSecurityTest = triggers.includes('security_testing');
  const noRollback = !changeRequest.hasRollbackPlan;

  let riskRating, approvalPath;
  const riskFactors = [];
  const mitigationSteps = [];
  const followUpQuestions = [];

  if (hasCritical) riskFactors.push('critical system(s) involved');
  if (highImpact) riskFactors.push(`high user impact (${changeRequest.estimatedImpactedUsers} users)`);
  if (duringBusinessHours) riskFactors.push('scheduled during business hours');
  if (noRollback) riskFactors.push('no rollback plan provided');
  if (isSecurityTest) riskFactors.push('security testing activity that may impact systems');

  if ((hasCritical && highImpact) || (hasCritical && noRollback) || riskFactors.length >= 3) {
    riskRating = 'high';
    approvalPath = 'cab_review';
  } else if (hasCritical || highImpact || isSecurityTest || (duringBusinessHours && noRollback)) {
    riskRating = 'medium';
    approvalPath = 'manager_documented';
  } else {
    riskRating = 'low';
    approvalPath = 'manager_only';
  }

  if (noRollback) mitigationSteps.push('Develop and document a rollback plan before implementing the change.');
  if (duringBusinessHours) mitigationSteps.push('Consider rescheduling to outside business hours (before 8 AM or after 6 PM, or on a weekend).');
  if (highImpact) mitigationSteps.push('Consider a phased rollout to reduce the number of users impacted at once.');
  if (hasCritical) mitigationSteps.push('Ensure the change has been tested on a non-production system first.');
  if (isSecurityTest) {
    mitigationSteps.push('Notify the SOC/security operations team and affected system owners before testing begins.');
    mitigationSteps.push('Ensure testing scope and rules of engagement are documented and agreed upon.');
    mitigationSteps.push('Have an emergency stop procedure in place in case testing causes unintended disruption.');
  }
  mitigationSteps.push('Notify affected teams and users at least 24 hours in advance.');

  if (hasCritical) {
    followUpQuestions.push('Have you tested this change on a non-production system first? If so, what were the results?');
    followUpQuestions.push('Are there dependent systems that might be affected if this change fails?');
  }
  if (highImpact) {
    followUpQuestions.push('Is there a way to phase this rollout to reduce the number of users impacted at once?');
  }
  if (isSecurityTest) {
    followUpQuestions.push('What is the scope of the security test, and are there specific systems that should be excluded?');
    followUpQuestions.push('Has the testing team coordinated with system owners and the SOC to avoid false-positive incident response?');
  }
  if (hasCritical && highImpact) {
    followUpQuestions.push('What is your estimated time to rollback if the change causes a critical failure?');
  }

  // Cap at 3 follow-up questions
  const cappedQuestions = followUpQuestions.slice(0, 3);

  const windowRec = duringBusinessHours && riskRating !== 'low'
    ? `The change is scheduled during business hours. Consider moving it to an off-hours window to reduce risk.`
    : null;

  return {
    riskRating,
    riskSummary: `This change has been rated ${riskRating.toUpperCase()} risk. ${riskFactors.length > 0 ? `Key factors: ${riskFactors.join('; ')}.` : 'No significant risk factors detected.'}`,
    approvalPathRecommendation: approvalPath,
    mitigationSteps,
    windowRecommendation: windowRec,
    followUpQuestions: cappedQuestions,
    needsFollowUp: cappedQuestions.length > 0,
  };
}

function generateFallbackFollowUpEvaluation(changeRequest, systems, previousEval, answers, duringBusinessHours) {
  // Simple heuristic: if answers indicate testing was done and rollback is fast, reduce risk
  const answersText = answers.join(' ').toLowerCase();
  const positiveSignals = ['tested', 'yes', 'verified', 'confirmed', 'minutes', 'quick', 'phased', 'gradual'];
  const positiveCount = positiveSignals.filter(s => answersText.includes(s)).length;

  let riskRating = previousEval.riskRating;
  if (positiveCount >= 2 && riskRating === 'high') riskRating = 'medium';
  else if (positiveCount >= 2 && riskRating === 'medium') riskRating = 'low';

  const approvalMap = { low: 'manager_only', medium: 'manager_documented', high: 'cab_review' };

  return {
    riskRating,
    riskSummary: `After reviewing follow-up answers, this change has been ${riskRating === previousEval.riskRating ? 'maintained' : 'adjusted'} to ${riskRating.toUpperCase()} risk. ${positiveCount >= 2 ? 'The additional context provided indicates adequate preparation and risk mitigation.' : 'The follow-up answers did not significantly reduce the identified risk factors.'}`,
    approvalPathRecommendation: approvalMap[riskRating],
    mitigationSteps: previousEval.mitigationSteps || [],
    windowRecommendation: duringBusinessHours && riskRating !== 'low'
      ? 'Consider moving to an off-hours maintenance window.'
      : null,
    followUpQuestions: [],
    needsFollowUp: false,
  };
}

module.exports = { performInitialEvaluation, performFollowUpEvaluation };
