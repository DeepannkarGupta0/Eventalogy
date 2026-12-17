import { initVerifyFirestore, formatOverallStatus } from './verifyHelper';

async function verifyNotifications() {
  const db = initVerifyFirestore();

  const eventsSnap = await db.collection('events').get();
  const valid_events_Ids = new Set<string>();
  eventsSnap.forEach((doc: any) => valid_events_Ids.add(doc.id));

  const usersSnap = await db.collection('users').get();
  const valid_users_Ids = new Set<string>();
  usersSnap.forEach((doc: any) => valid_users_Ids.add(doc.id));

  const snap = await db.collection('notifications').get();
  let totalCount = 0;

  const invalidId: string[] = [];
  const unexpectedFields: string[] = [];
  const typeViolations: string[] = [];
  const refViolations: string[] = [];

  const expectedFields = new Set([
    'notificationId', 'userId', 'type', 'title', 'message', 'eventId',
    'read', 'isRead', 'metadata', 'createdAt', 'updatedAt',
    'workflowId', 'eventType', 'recipientId', 'recipientRole', 'body',
    'channels', 'dispatchedAt',
  ]);

  console.log('--- NOTIFICATIONS DOCUMENTS ---');
  snap.forEach((doc: any) => {
    totalCount++;
    const data = doc.data();

    if (!data.notificationId || data.notificationId !== doc.id) invalidId.push(doc.id);

    const nType = data.type ?? data.eventType;
    const nMessage = data.message ?? data.body;
    const nUserId = data.userId ?? data.recipientId;

    if (nType !== undefined && typeof nType !== 'string') typeViolations.push(`${doc.id} (type should be string)`);
    if (data.title !== undefined && typeof data.title !== 'string') typeViolations.push(`${doc.id} (title should be string)`);
    if (nMessage !== undefined && typeof nMessage !== 'string') typeViolations.push(`${doc.id} (message should be string)`);
    if (data.read !== undefined && typeof data.read !== 'boolean') typeViolations.push(`${doc.id} (read should be boolean)`);
    if (!data.userId) typeViolations.push(`${doc.id} (missing canonical userId)`);
    if (!data.type) typeViolations.push(`${doc.id} (missing canonical type)`);
    if (!data.message) typeViolations.push(`${doc.id} (missing canonical message)`);

    if (data.eventId && !valid_events_Ids.has(data.eventId)) refViolations.push(`${doc.id} (eventId: ${data.eventId})`);
    if (!nUserId) {
      refViolations.push(`${doc.id} (missing userId/recipientId)`);
    } else if (!data.recipientRole && !valid_users_Ids.has(nUserId)) {
      refViolations.push(`${doc.id} (userId: ${nUserId})`);
    }

    for (const key of Object.keys(data)) {
      if (!expectedFields.has(key)) unexpectedFields.push(`${doc.id} (${key})`);
    }
  });

  const passed = invalidId.length === 0 && unexpectedFields.length === 0 && typeViolations.length === 0 && refViolations.length === 0;

  console.log('--- VERIFICATION REPORT: Notifications ---');
  console.log(`Collection checked: notifications`);
  console.log(`Number of documents checked: ${totalCount}`);
  console.log(`Unexpected documents / invalid IDs: ${invalidId.length > 0 ? invalidId.join(', ') : 'None'}`);
  console.log(`Unexpected fields: ${unexpectedFields.length > 0 ? unexpectedFields.join(', ') : 'None'}`);
  console.log(`Schema/type violations: ${typeViolations.length > 0 ? typeViolations.slice(0, 10).join(', ') : 'None'} (${typeViolations.length})`);
  console.log(`Reference/integrity issues: ${refViolations.length > 0 ? refViolations.slice(0, 10).join(', ') : 'None'} (${refViolations.length})`);
  console.log(`Security-rule issues: None detected via Admin SDK`);
  console.log(`Overall status: ${formatOverallStatus(passed, totalCount)}`);
  console.log('');

  process.exit(passed ? 0 : 1);
}

verifyNotifications().catch((err) => {
  console.error('Fatal verification error:', err);
  process.exit(1);
});
