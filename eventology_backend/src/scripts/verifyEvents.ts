import { initVerifyFirestore, formatOverallStatus } from './verifyHelper';

async function verifyEvents() {
  const db = initVerifyFirestore();

  const usersSnap = await db.collection('users').get();
  const valid_users_Ids = new Set<string>();
  usersSnap.forEach((doc: any) => valid_users_Ids.add(doc.id));

  const eventTypesSnap = await db.collection('eventTypes').get();
  const valid_eventTypes_Ids = new Set<string>();
  eventTypesSnap.forEach((doc: any) => valid_eventTypes_Ids.add(doc.id));

  const locationsSnap = await db.collection('locations').get();
  const valid_locations_Ids = new Set<string>();
  locationsSnap.forEach((doc: any) => valid_locations_Ids.add(doc.id));

  const venuesSnap = await db.collection('venues').get();
  const valid_venues_Ids = new Set<string>();
  venuesSnap.forEach((doc: any) => valid_venues_Ids.add(doc.id));

  const snap = await db.collection('events').get();
  let totalCount = 0;

  const invalidId: string[] = [];
  const unexpectedFields: string[] = [];
  const typeViolations: string[] = [];
  const refViolations: string[] = [];

  const expectedFields = new Set([
    'eventId', 'customerId', 'userId', 'eventTypeId', 'eventType', 'title',
    'eventDate', 'eventDateStr', 'guestCount', 'budget', 'locationId', 'city',
    'venueId', 'requirements', 'status', 'paymentStatus', 'conversationId',
    'workflowId', 'technicalReviewStatus', 'technicalReviews', 'artifacts',
    'createdAtIso', 'createdAt', 'updatedAt',
  ]);

  console.log('--- EVENTS DOCUMENTS ---');
  snap.forEach((doc: any) => {
    totalCount++;
    const data = doc.data();

    if (!data.eventId || data.eventId !== doc.id) invalidId.push(doc.id);

    if (data.title !== undefined && typeof data.title !== 'string') typeViolations.push(`${doc.id} (title should be string)`);
    if (data.status !== undefined && typeof data.status !== 'string') typeViolations.push(`${doc.id} (status should be string)`);

    const ownerId = data.customerId || data.userId;
    if (!ownerId || !valid_users_Ids.has(ownerId)) refViolations.push(`${doc.id} (customerId/userId: ${ownerId})`);
    if (data.eventTypeId && !valid_eventTypes_Ids.has(data.eventTypeId)) refViolations.push(`${doc.id} (eventTypeId: ${data.eventTypeId})`);
    if (data.locationId && !valid_locations_Ids.has(data.locationId)) refViolations.push(`${doc.id} (locationId: ${data.locationId})`);
    if (data.venueId && !valid_venues_Ids.has(data.venueId)) refViolations.push(`${doc.id} (venueId: ${data.venueId})`);

    for (const key of Object.keys(data)) {
      if (!expectedFields.has(key)) unexpectedFields.push(`${doc.id} (${key})`);
    }
  });

  const passed = invalidId.length === 0 && unexpectedFields.length === 0 && typeViolations.length === 0 && refViolations.length === 0;

  console.log('--- VERIFICATION REPORT: Events ---');
  console.log(`Collection checked: events`);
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

verifyEvents().catch((err) => {
  console.error('Fatal verification error:', err);
  process.exit(1);
});
