import { initVerifyFirestore, formatOverallStatus } from './verifyHelper';

async function verifyVendors() {
  const db = initVerifyFirestore();
  const vendorsSnap = await db.collection('vendors').get();

  const categoriesSnap = await db.collection('categories').get();
  const validCategoryIds = new Set<string>();
  categoriesSnap.forEach((doc: any) => validCategoryIds.add(doc.id));

  const servicesSnap = await db.collection('services').get();
  const validServiceIds = new Set<string>();
  servicesSnap.forEach((doc: any) => validServiceIds.add(doc.id));

  const locationsSnap = await db.collection('locations').get();
  const validLocationIds = new Set<string>();
  locationsSnap.forEach((doc: any) => validLocationIds.add(doc.id));

  const validStatuses = ['pending', 'active', 'suspended', 'inactive'];
  const validPricingModels = ['fixed', 'per_person', 'per_plate', 'per_event', 'hourly', 'custom', 'package', 'quote'];

  let totalCount = 0;

  const invalidVendorId: string[] = [];
  const invalidUserId: string[] = [];
  const invalidStatus: string[] = [];
  const invalidPricingModel: string[] = [];
  const missingBusinessName: string[] = [];
  const missingOwnerName: string[] = [];
  const invalidCategoryRefs: string[] = [];
  const invalidServiceRefs: string[] = [];
  const invalidLocationRefs: string[] = [];
  const invalidRating: string[] = [];
  const unexpectedFields: string[] = [];

  const seenBusinessNames = new Map<string, number>();
  const seenUserIds = new Map<string, number>();

  const expectedFields = new Set([
    'vendorId', 'userId', 'businessName', 'ownerName', 'description',
    'categoryIds', 'serviceIds', 'locationId', 'phone', 'email',
    'pricingModel', 'basePrice', 'baseDayRatePaise', 'priceRange', 'pricingNotes',
    'portfolioImages', 'rating', 'verified', 'status', 'payoutStatus',
    'availabilityConfigured', 'createdAt', 'updatedAt',
  ]);

  console.log('--- VENDOR DOCUMENTS ---');
  vendorsSnap.forEach((doc: any) => {
    totalCount++;
    const data = doc.data();

    if (!data.vendorId || data.vendorId !== doc.id) invalidVendorId.push(doc.id);
    if (!data.userId) invalidUserId.push(doc.id);

    if (!data.businessName || typeof data.businessName !== 'string' || data.businessName.trim() === '') {
      missingBusinessName.push(doc.id);
    }
    if (!data.ownerName || typeof data.ownerName !== 'string' || data.ownerName.trim() === '') {
      missingOwnerName.push(doc.id);
    }

    if (!validStatuses.includes(data.status)) invalidStatus.push(doc.id);

    if (data.pricingModel && !validPricingModels.includes(data.pricingModel)) {
      invalidPricingModel.push(`${doc.id} (${data.pricingModel})`);
    }

    if (data.rating !== undefined && data.rating !== null && (typeof data.rating !== 'number' || data.rating < 0 || data.rating > 5)) {
      invalidRating.push(doc.id);
    }

    if (!Array.isArray(data.categoryIds) || data.categoryIds.length === 0) {
      invalidCategoryRefs.push(doc.id);
    } else {
      for (const catId of data.categoryIds) {
        if (!validCategoryIds.has(catId)) invalidCategoryRefs.push(`${doc.id} (${catId})`);
      }
    }

    if (data.serviceIds && Array.isArray(data.serviceIds)) {
      for (const srvId of data.serviceIds) {
        if (!validServiceIds.has(srvId)) invalidServiceRefs.push(`${doc.id} (${srvId})`);
      }
    }

    if (data.locationId && !validLocationIds.has(data.locationId)) {
      invalidLocationRefs.push(`${doc.id} (${data.locationId})`);
    }

    if (data.businessName) {
      const bname = data.businessName.toLowerCase();
      seenBusinessNames.set(bname, (seenBusinessNames.get(bname) || 0) + 1);
    }
    if (data.userId && data.userId !== 'system_seed') {
      seenUserIds.set(data.userId, (seenUserIds.get(data.userId) || 0) + 1);
    }

    for (const key of Object.keys(data)) {
      if (!expectedFields.has(key)) unexpectedFields.push(`${doc.id} (${key})`);
    }
  });

  const duplicateBusinessNames = Array.from(seenBusinessNames.entries()).filter(e => e[1] > 1).map(e => e[0]);
  const duplicateUserIds = Array.from(seenUserIds.entries()).filter(e => e[1] > 1).map(e => e[0]);

  const passed =
    invalidVendorId.length === 0 &&
    invalidUserId.length === 0 &&
    invalidStatus.length === 0 &&
    invalidPricingModel.length === 0 &&
    missingBusinessName.length === 0 &&
    missingOwnerName.length === 0 &&
    invalidCategoryRefs.length === 0 &&
    invalidServiceRefs.length === 0 &&
    invalidLocationRefs.length === 0 &&
    invalidRating.length === 0 &&
    unexpectedFields.length === 0;

  console.log('--- VERIFICATION REPORT: Vendors ---');
  console.log(`Total vendor documents: ${totalCount}`);
  console.log(`Invalid/missing vendorId: ${invalidVendorId.length > 0 ? invalidVendorId.slice(0, 10).join(', ') : 'None'} (${invalidVendorId.length})`);
  console.log(`Invalid/missing userId: ${invalidUserId.length > 0 ? invalidUserId.slice(0, 10).join(', ') : 'None'} (${invalidUserId.length})`);
  console.log(`Invalid status: ${invalidStatus.length > 0 ? invalidStatus.slice(0, 10).join(', ') : 'None'} (${invalidStatus.length})`);
  console.log(`Invalid pricingModel: ${invalidPricingModel.length > 0 ? invalidPricingModel.slice(0, 10).join(', ') : 'None'} (${invalidPricingModel.length})`);
  console.log(`Missing businessName: ${missingBusinessName.length > 0 ? missingBusinessName.slice(0, 10).join(', ') : 'None'} (${missingBusinessName.length})`);
  console.log(`Missing ownerName: ${missingOwnerName.length > 0 ? missingOwnerName.slice(0, 10).join(', ') : 'None'} (${missingOwnerName.length})`);
  console.log(`Invalid category references: ${invalidCategoryRefs.length > 0 ? invalidCategoryRefs.slice(0, 10).join(', ') : 'None'} (${invalidCategoryRefs.length})`);
  console.log(`Invalid service references: ${invalidServiceRefs.length > 0 ? invalidServiceRefs.slice(0, 10).join(', ') : 'None'} (${invalidServiceRefs.length})`);
  console.log(`Invalid location references: ${invalidLocationRefs.length > 0 ? invalidLocationRefs.slice(0, 10).join(', ') : 'None'} (${invalidLocationRefs.length})`);
  console.log(`Invalid rating: ${invalidRating.length > 0 ? invalidRating.slice(0, 10).join(', ') : 'None'} (${invalidRating.length})`);
  console.log(`Duplicate business names: ${duplicateBusinessNames.length}`);
  console.log(`Duplicate non-seed userId associations: ${duplicateUserIds.length}`);
  console.log(`Unexpected fields: ${unexpectedFields.length > 0 ? unexpectedFields.slice(0, 10).join(', ') : 'None'} (${unexpectedFields.length})`);
  console.log(`Overall status: ${formatOverallStatus(passed, totalCount)}`);

  process.exit(passed ? 0 : 1);
}

verifyVendors().catch((err) => {
  console.error('Fatal verification error:', err);
  process.exit(1);
});
