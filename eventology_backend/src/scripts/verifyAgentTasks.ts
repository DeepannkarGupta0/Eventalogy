import { initVerifyFirestore, formatOverallStatus } from './verifyHelper';

async function verifyAgentTasks() {
  const db = initVerifyFirestore();

  const eventsSnap = await db.collection('events').get();
  const valid_events_Ids = new Set<string>();
  eventsSnap.forEach((doc: any) => valid_events_Ids.add(doc.id));

  const snap = await db.collection('agent_tasks').get();
  let totalCount = 0;

  const invalidId: string[] = [];
  const unexpectedFields: string[] = [];
  const typeViolations: string[] = [];
  const refViolations: string[] = [];

  const expectedFields = new Set([
    'taskId', 'agentType', 'eventId', 'workflowId', 'taskType',
    'reviewCategory', 'requiredRole', 'findings', 'history', 'unresolvedItems',
    'approvalRequest', 'input', 'output', 'status', 'requiresApproval',
    'approvedBy', 'decidedAt', 'error', 'createdAt', 'updatedAt', 'completedAt',
  ]);

  console.log('--- AGENT TASKS DOCUMENTS ---');
  snap.forEach((doc: any) => {
    totalCount++;
    const data = doc.data();

    if (!data.taskId || data.taskId !== doc.id) invalidId.push(doc.id);

    if (data.agentType !== undefined && typeof data.agentType !== 'string') typeViolations.push(`${doc.id} (agentType should be string)`);
    if (data.taskType !== undefined && typeof data.taskType !== 'string') typeViolations.push(`${doc.id} (taskType should be string)`);
    if (data.status !== undefined && typeof data.status !== 'string') typeViolations.push(`${doc.id} (status should be string)`);
    if (data.requiresApproval !== undefined && typeof data.requiresApproval !== 'boolean') typeViolations.push(`${doc.id} (requiresApproval should be boolean)`);
    if (data.input !== undefined && typeof data.input !== 'object') typeViolations.push(`${doc.id} (input should be object)`);
    if (data.output !== undefined && data.output !== null && typeof data.output !== 'object') typeViolations.push(`${doc.id} (output should be object/null)`);

    if (data.eventId && !valid_events_Ids.has(data.eventId)) refViolations.push(`${doc.id} (eventId: ${data.eventId})`);

    for (const key of Object.keys(data)) {
      if (!expectedFields.has(key)) unexpectedFields.push(`${doc.id} (${key})`);
    }
  });

  const passed = invalidId.length === 0 && unexpectedFields.length === 0 && typeViolations.length === 0 && refViolations.length === 0;

  console.log('--- VERIFICATION REPORT: Agent Tasks ---');
  console.log(`Collection checked: agent_tasks`);
  console.log(`Number of documents checked: ${totalCount}`);
  console.log(`Unexpected documents / invalid IDs: ${invalidId.length > 0 ? invalidId.join(', ') : 'None'}`);
  console.log(`Unexpected fields: ${unexpectedFields.length > 0 ? unexpectedFields.join(', ') : 'None'}`);
  console.log(`Schema/type violations: ${typeViolations.length > 0 ? typeViolations.join(', ') : 'None'}`);
  console.log(`Reference/integrity issues: ${refViolations.length > 0 ? refViolations.join(', ') : 'None'}`);
  console.log(`Security-rule issues: None detected via Admin SDK`);
  console.log(`Overall status: ${formatOverallStatus(passed, totalCount)}`);
  console.log('');

  process.exit(passed ? 0 : 1);
}

verifyAgentTasks().catch((err) => {
  console.error('Fatal verification error:', err);
  process.exit(1);
});
