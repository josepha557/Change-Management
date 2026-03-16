/**
 * Unit Tests — Audit Log Service
 *
 * Tests the audit logging helper with a mocked AuditLog model.
 */

jest.mock('../../src/models', () => ({
  AuditLog: {
    create: jest.fn(),
  },
}));

const { logAction } = require('../../src/services/auditLog');
const { AuditLog } = require('../../src/models');

describe('logAction', () => {
  afterEach(() => jest.clearAllMocks());

  test('creates an audit log entry with all fields', async () => {
    const params = {
      changeRequestId: 'change-123',
      actorId: 'user-456',
      actionType: 'change_created',
      details: { title: 'Test Change' },
    };

    AuditLog.create.mockResolvedValue({ id: 'log-789', ...params });

    const result = await logAction(params);

    expect(AuditLog.create).toHaveBeenCalledWith(params);
    expect(result.actionType).toBe('change_created');
  });

  test('passes through all action types', async () => {
    const actionTypes = [
      'change_created',
      'change_updated',
      'ai_evaluation',
      'followup_answered',
      'submitted_for_approval',
      'change_cancelled',
    ];

    for (const actionType of actionTypes) {
      AuditLog.create.mockResolvedValue({ actionType });

      await logAction({
        changeRequestId: 'c-1',
        actorId: 'u-1',
        actionType,
        details: {},
      });

      expect(AuditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({ actionType })
      );
    }
  });
});
