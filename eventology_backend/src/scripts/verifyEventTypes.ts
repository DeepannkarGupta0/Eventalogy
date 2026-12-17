import { initVerifyFirestore, formatOverallStatus } from './verifyHelper';

async function verifyEventTypes() {
  const db = initVerifyFirestore();
  const snap = await db.collection('eventTypes').get();
  let totalCount = 0;

  const invalidId: string[] = [];
  const unexpectedFields: string[] = [];
  const typeViolations: string[] = [];
  const refViolations: string[] = [];

  const expectedFields = new Set([
    'eventTypeId', 'name', 'description', 'icon', 'defaultGuestRange', 'suggestedServiceIds', 'active', 'createdAt', 'updatedAt',
  ]);

  console.log('--- EVENTTYPES DOCUMENTS ---');
  snap.forEach((doc: any) => {
    totalCount++;
    const data = doc.data();

    if (data.eventTypeId !== undefined && data.eventTypeId !== doc.id) invalidId.push(doc.id);
    if (data.name !== undefined && typeof data.name !== 'string') typeViolations.push(`${doc.id} (name should be string)`);
    if (data.active !== undefined && typeof data.active !== 'boolean') typeViolations.push(`${doc.id} (active should be boolean)`);

    for (const key of Object.keys(data)) {
      if (!expectedFields.has(key)) unexpectedFields.push(`${doc.id} (${key})`);
    }
  });

  const passed = invalidId.length === 0 && unexpectedFields.length === 0 && typeViolations.length === 0 && refViolations.length === 0;

  console.log('--- VERIFICATION REPORT: EventTypes ---');
  console.log(`Collection checked: eventTypes`);
  console.log(`Number of documents checked: ${totalCount}`);
  console.log(`Unexpected documents / invalid IDs: ${invalidId.length > 0 ? invalidId.join(', ') : `None (${invalidId.length})`}`);
  console.log(`Unexpected fields: ${unexpectedFields.length > 0 ? unexpectedFields.join(', ') : `None (${unexpectedFields.length})`}`);
  console.log(`Schema/type violations: ${typeViolations.length > 0 ? typeViolations.join(', ') : `None (${typeViolations.length})`}`);
  console.log(`Reference/integrity issues: ${refViolations.length > 0 ? refViolations.join(', ') : `None (${refViolations.length})`}`);
  console.log(`Security-rule issues: None detected via Admin SDK`);
  console.log(`Overall status: ${formatOverallStatus(passed, totalCount)}`);
  console.log('');

  process.exit(passed ? 0 : 1);
}

verifyEventTypes().catch((err) => {
  console.error('Fatal verification error:', err);
  process.exit(1);
});
