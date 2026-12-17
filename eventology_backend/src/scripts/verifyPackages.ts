import { initVerifyFirestore, formatOverallStatus } from './verifyHelper';

async function verifyPackages() {
  const db = initVerifyFirestore();
  const packagesSnap = await db.collection('packages').get();

  const servicesSnap = await db.collection('services').get();
  const validServiceIds = new Set<string>();
  servicesSnap.forEach((doc: any) => validServiceIds.add(doc.id));

  let totalCount = 0;

  const invalidPackageId: string[] = [];
  const duplicateNames: string[] = [];
  const missingName: string[] = [];
  const invalidServiceRefs: string[] = [];
  const missingServiceIds: string[] = [];
  const invalidPrice: string[] = [];
  const invalidDiscount: string[] = [];
  const unexpectedFields: string[] = [];

  const seenNames = new Set<string>();

  const expectedFields = new Set([
    'packageId', 'name', 'description', 'serviceIds', 'price',
    'discount', 'eventType', 'inclusions', 'active', 'createdAt', 'updatedAt',
  ]);

  console.log('--- PACKAGE DOCUMENTS ---');
  packagesSnap.forEach((doc: any) => {
    totalCount++;
    const data = doc.data();

    if (!data.packageId || data.packageId !== doc.id) invalidPackageId.push(doc.id);
    if (!data.name || typeof data.name !== 'string' || data.name.trim() === '') {
      missingName.push(doc.id);
    } else {
      if (seenNames.has(data.name)) duplicateNames.push(doc.id);
      seenNames.add(data.name);
    }

    if (!data.serviceIds || !Array.isArray(data.serviceIds) || data.serviceIds.length === 0) {
      missingServiceIds.push(doc.id);
    } else {
      for (const svcId of data.serviceIds) {
        if (!validServiceIds.has(svcId)) {
          invalidServiceRefs.push(`${doc.id} (svc: ${svcId})`);
        }
      }
    }

    if (typeof data.price !== 'number' || data.price < 0) {
      invalidPrice.push(doc.id);
    }

    if (data.discount !== undefined && data.discount !== null) {
      if (typeof data.discount !== 'number' || data.discount < 0) {
        invalidDiscount.push(doc.id);
      }
    }

    for (const key of Object.keys(data)) {
      if (!expectedFields.has(key)) unexpectedFields.push(`${doc.id} (${key})`);
    }
  });

  const passed =
    invalidPackageId.length === 0 &&
    missingName.length === 0 &&
    duplicateNames.length === 0 &&
    missingServiceIds.length === 0 &&
    invalidServiceRefs.length === 0 &&
    invalidPrice.length === 0 &&
    invalidDiscount.length === 0 &&
    unexpectedFields.length === 0;

  console.log('--- VERIFICATION REPORT: Packages ---');
  console.log(`Total package documents: ${totalCount}`);
  console.log(`Invalid/missing packageId: ${invalidPackageId.length > 0 ? invalidPackageId.join(', ') : 'None'}`);
  console.log(`Missing name: ${missingName.length > 0 ? missingName.join(', ') : 'None'}`);
  console.log(`Duplicate names: ${duplicateNames.length > 0 ? duplicateNames.join(', ') : 'None'}`);
  console.log(`Missing serviceIds: ${missingServiceIds.length > 0 ? missingServiceIds.join(', ') : 'None'}`);
  console.log(`Invalid service references: ${invalidServiceRefs.length > 0 ? invalidServiceRefs.join(', ') : 'None'}`);
  console.log(`Invalid price: ${invalidPrice.length > 0 ? invalidPrice.join(', ') : 'None'}`);
  console.log(`Invalid discount: ${invalidDiscount.length > 0 ? invalidDiscount.join(', ') : 'None'}`);
  console.log(`Unexpected fields: ${unexpectedFields.length > 0 ? unexpectedFields.join(', ') : 'None'}`);
  console.log(`Overall status: ${formatOverallStatus(passed, totalCount)}`);

  process.exit(passed ? 0 : 1);
}

verifyPackages().catch((err) => {
  console.error('Fatal verification error:', err);
  process.exit(1);
});
