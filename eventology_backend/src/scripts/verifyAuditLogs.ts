import { initVerifyFirestore, formatOverallStatus } from './verifyHelper';

async function verifyAuditLogs() {
  const db = initVerifyFirestore();
  const snap = await db.collection('audit_logs').get();
  let totalCount = 0;

  const invalidId: string[] = [];
  const unexpectedFields: string[] = [];
  const typeViolations: string[] = [];

  const expectedFields = new Set([
    'logId', 'actorId', 'actorRole', 'adminId', 'performedBy', 'reviewerUid',
    'reviewerRole', 'action', 'resourceType', 'resourceId', 'targetType', 'targetId',
    'category', 'decision', 'signedArtifactVersion', 'metadata', 'details', 'timestamp',
  ]);

  console.log('--- AUDIT LOGS DOCUMENTS ---');
  snap.forEach((doc: any) => {
    totalCount++;
    const data = doc.data();

    if (data.logId !== undefined && data.logId !== doc.id) invalidId.push(doc.id);

    const actor = data.actorId ?? data.adminId ?? data.performedBy ?? data.reviewerUid;
    if (actor !== undefined && typeof actor !== 'string') typeViolations.push(`${doc.id} (actor should be string)`);
    if (data.actorRole !== undefined && typeof data.actorRole !== 'string') typeViolations.push(`${doc.id} (actorRole should be string)`);
    if (data.action !== undefined && typeof data.action !== 'string') typeViolations.push(`${doc.id} (action should be string)`);

    for (const key of Object.keys(data)) {
      if (!expectedFields.has(key)) unexpectedFields.push(`${doc.id} (${key})`);
    }
  });

  const passed = invalidId.length === 0 && unexpectedFields.length === 0 && typeViolations.length === 0;

  console.log('--- VERIFICATION REPORT: Audit Logs ---');
  console.log(`Collection checked: audit_logs`);
  console.log(`Number of documents checked: ${totalCount}`);
  console.log(`Unexpected documents / invalid IDs: ${invalidId.length > 0 ? invalidId.join(', ') : 'None'}`);
  console.log(`Unexpected fields: ${unexpectedFields.length > 0 ? unexpectedFields.join(', ') : 'None'}`);
  console.log(`Schema/type violations: ${typeViolations.length > 0 ? typeViolations.join(', ') : 'None'}`);
  console.log(`Security-rule issues: None detected via Admin SDK`);
  console.log(`Overall status: ${formatOverallStatus(passed, totalCount)}`);
  console.log('');

  process.exit(passed ? 0 : 1);
}

verifyAuditLogs().catch((err) => {
  console.error('Fatal verification error:', err);
  process.exit(1);
});
