import { initVerifyFirestore, formatOverallStatus } from './verifyHelper';

async function verifyAllocations() {
  const db = initVerifyFirestore();

  const eventsSnap = await db.collection('events').get();
  const valid_events_Ids = new Set<string>();
  eventsSnap.forEach((doc: any) => valid_events_Ids.add(doc.id));

  const vendorsSnap = await db.collection('vendors').get();
  const valid_vendors_Ids = new Set<string>();
  vendorsSnap.forEach((doc: any) => valid_vendors_Ids.add(doc.id));

  const venuesSnap = await db.collection('venues').get();
  const valid_venues_Ids = new Set<string>();
  venuesSnap.forEach((doc: any) => valid_venues_Ids.add(doc.id));

  const servicesSnap = await db.collection('services').get();
  const valid_services_Ids = new Set<string>();
  servicesSnap.forEach((doc: any) => valid_services_Ids.add(doc.id));

  const snap = await db.collection('allocations').get();
  let totalCount = 0;

  const invalidId: string[] = [];
  const unexpectedFields: string[] = [];
  const typeViolations: string[] = [];
  const refViolations: string[] = [];

  const expectedFields = new Set([
    'allocationId', 'bookingId', 'eventId', 'vendorId', 'venueId', 'serviceId',
    'assignedBy', 'reservationId', 'rfqPackageId', 'quotationId', 'amount',
    'status', 'settlementEligibility', 'completionApprovedAt', 'completionApprovedBy',
    'fulfillmentBookingId', 'startTime', 'endTime', 'createdAt', 'updatedAt',
  ]);

  console.log('--- ALLOCATIONS DOCUMENTS ---');
  snap.forEach((doc: any) => {
    totalCount++;
    const data = doc.data();

    if (!data.allocationId || data.allocationId !== doc.id) invalidId.push(doc.id);

    if (data.assignedBy !== undefined && typeof data.assignedBy !== 'string') typeViolations.push(`${doc.id} (assignedBy should be string)`);
    if (data.status !== undefined && typeof data.status !== 'string') typeViolations.push(`${doc.id} (status should be string)`);

    if (!data.eventId || !valid_events_Ids.has(data.eventId)) refViolations.push(`${doc.id} (eventId: ${data.eventId})`);
    if (data.vendorId && !valid_vendors_Ids.has(data.vendorId)) refViolations.push(`${doc.id} (vendorId: ${data.vendorId})`);
    if (data.venueId && !valid_venues_Ids.has(data.venueId)) refViolations.push(`${doc.id} (venueId: ${data.venueId})`);
    if (!data.rfqPackageId && data.serviceId && !valid_services_Ids.has(data.serviceId)) refViolations.push(`${doc.id} (serviceId: ${data.serviceId})`);

    for (const key of Object.keys(data)) {
      if (!expectedFields.has(key)) unexpectedFields.push(`${doc.id} (${key})`);
    }
  });

  const passed = invalidId.length === 0 && unexpectedFields.length === 0 && typeViolations.length === 0 && refViolations.length === 0;

  console.log('--- VERIFICATION REPORT: Allocations ---');
  console.log(`Collection checked: allocations`);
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

verifyAllocations().catch((err) => {
  console.error('Fatal verification error:', err);
  process.exit(1);
});
