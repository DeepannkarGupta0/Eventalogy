import { initVerifyFirestore, formatOverallStatus } from './verifyHelper';

async function verifyVenues() {
  const db = initVerifyFirestore();
  const venuesSnap = await db.collection('venues').get();

  const locationsSnap = await db.collection('locations').get();
  const validLocationIds = new Set<string>();
  locationsSnap.forEach((doc: any) => validLocationIds.add(doc.id));

  const venueTypesSnap = await db.collection('venueTypes').get();
  const validVenueTypeIds = new Set<string>();
  venueTypesSnap.forEach((doc: any) => validVenueTypeIds.add(doc.id));

  const validStatuses = ['pending', 'active', 'suspended', 'inactive'];

  let totalCount = 0;

  const invalidVenueId: string[] = [];
  const missingName: string[] = [];
  const invalidStatus: string[] = [];
  const invalidLocationRefs: string[] = [];
  const invalidVenueTypeRefs: string[] = [];
  const invalidCapacity: string[] = [];
  const unexpectedFields: string[] = [];

  const expectedFields = new Set([
    'venueId', 'name', 'description', 'venueTypeId', 'locationId',
    'capacity', 'priceFrom', 'priceTo', 'basePrice', 'pricingModel', 'pricingNotes',
    'amenities', 'images', 'contactName', 'contactPhone',
    'technicalSpecifications', 'status', 'verified', 'createdAt', 'updatedAt',
  ]);

  console.log('--- VENUE DOCUMENTS ---');
  venuesSnap.forEach((doc: any) => {
    totalCount++;
    const data = doc.data();

    if (!data.venueId || data.venueId !== doc.id) invalidVenueId.push(doc.id);
    if (!data.name || typeof data.name !== 'string' || data.name.trim() === '') missingName.push(doc.id);
    if (!validStatuses.includes(data.status)) invalidStatus.push(doc.id);

    if (typeof data.capacity !== 'number' || data.capacity < 0) {
      invalidCapacity.push(doc.id);
    }

    if (!data.locationId || !validLocationIds.has(data.locationId)) {
      invalidLocationRefs.push(doc.id);
    }

    if (!data.venueTypeId || !validVenueTypeIds.has(data.venueTypeId)) {
      invalidVenueTypeRefs.push(doc.id);
    }

    for (const key of Object.keys(data)) {
      if (!expectedFields.has(key)) unexpectedFields.push(`${doc.id} (${key})`);
    }
  });

  const passed =
    invalidVenueId.length === 0 &&
    missingName.length === 0 &&
    invalidStatus.length === 0 &&
    invalidLocationRefs.length === 0 &&
    invalidVenueTypeRefs.length === 0 &&
    invalidCapacity.length === 0 &&
    unexpectedFields.length === 0;

  console.log('--- VERIFICATION REPORT: Venues ---');
  console.log(`Total venue documents: ${totalCount}`);
  console.log(`Invalid/missing venueId: ${invalidVenueId.length > 0 ? invalidVenueId.slice(0, 10).join(', ') : 'None'} (${invalidVenueId.length})`);
  console.log(`Missing name: ${missingName.length > 0 ? missingName.slice(0, 10).join(', ') : 'None'} (${missingName.length})`);
  console.log(`Invalid status: ${invalidStatus.length > 0 ? invalidStatus.slice(0, 10).join(', ') : 'None'} (${invalidStatus.length})`);
  console.log(`Invalid location references: ${invalidLocationRefs.length > 0 ? invalidLocationRefs.slice(0, 10).join(', ') : 'None'} (${invalidLocationRefs.length})`);
  console.log(`Invalid venueType references: ${invalidVenueTypeRefs.length > 0 ? invalidVenueTypeRefs.slice(0, 10).join(', ') : 'None'} (${invalidVenueTypeRefs.length})`);
  console.log(`Invalid capacity: ${invalidCapacity.length > 0 ? invalidCapacity.slice(0, 10).join(', ') : 'None'} (${invalidCapacity.length})`);
  console.log(`Unexpected fields: ${unexpectedFields.length > 0 ? unexpectedFields.slice(0, 10).join(', ') : 'None'} (${unexpectedFields.length})`);
  console.log(`Overall status: ${formatOverallStatus(passed, totalCount)}`);

  process.exit(passed ? 0 : 1);
}

verifyVenues().catch((err) => {
  console.error('Fatal verification error:', err);
  process.exit(1);
});
