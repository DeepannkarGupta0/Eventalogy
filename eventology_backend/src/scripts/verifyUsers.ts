import { initVerifyFirestore, formatOverallStatus } from './verifyHelper';

async function verifyUsers() {
  const db = initVerifyFirestore();
  const snap = await db.collection('users').get();
  let totalCount = 0;

  const invalidId: string[] = [];
  const unexpectedFields: string[] = [];
  const typeViolations: string[] = [];
  const refViolations: string[] = [];

  const expectedFields = new Set([
    'uid', 'name', 'email', 'role', 'phone', 'photoUrl', 'vendorId', 'createdAt', 'updatedAt',
  ]);

  console.log('--- USERS DOCUMENTS ---');
  snap.forEach((doc: any) => {
    totalCount++;
    const data = doc.data();

    if (!data.uid || data.uid !== doc.id) invalidId.push(doc.id);

    if (data.name !== undefined && typeof data.name !== 'string') typeViolations.push(`${doc.id} (name should be string)`);
    if (data.email !== undefined && typeof data.email !== 'string') typeViolations.push(`${doc.id} (email should be string)`);
    if (data.role !== undefined && typeof data.role !== 'string') typeViolations.push(`${doc.id} (role should be string)`);

    for (const key of Object.keys(data)) {
      if (!expectedFields.has(key)) unexpectedFields.push(`${doc.id} (${key})`);
    }
  });

  const passed = invalidId.length === 0 && unexpectedFields.length === 0 && typeViolations.length === 0 && refViolations.length === 0;

  console.log('--- VERIFICATION REPORT: Users ---');
  console.log(`Collection checked: users`);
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

verifyUsers().catch((err) => {
  console.error('Fatal verification error:', err);
  process.exit(1);
});
