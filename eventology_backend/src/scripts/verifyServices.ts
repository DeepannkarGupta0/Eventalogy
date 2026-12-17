import { initVerifyFirestore, formatOverallStatus } from './verifyHelper';

async function verifyServices() {
  const db = initVerifyFirestore();

  const categoriesSnap = await db.collection('categories').get();
  const validCategoryIds = new Set<string>();
  const categoryMap = new Map<string, string>();
  categoriesSnap.forEach((doc: any) => {
    validCategoryIds.add(doc.id);
    categoryMap.set(doc.id, doc.data().name || '');
  });

  const servicesSnap = await db.collection('services').get();

  let totalCount = 0;
  const invalidId: string[] = [];
  const missingName: string[] = [];
  const duplicateNames: string[] = [];
  const invalidCategoryRefs: string[] = [];
  const typeViolations: string[] = [];
  const unexpectedFields: string[] = [];

  const seenNames = new Set<string>();
  const expectedFields = new Set([
    'serviceId', 'name', 'description', 'categoryId', 'active',
    'pricingModel', 'basePrice', 'images', 'createdAt', 'updatedAt',
  ]);

  console.log('--- SERVICE DOCUMENTS ---');
  servicesSnap.forEach((doc: any) => {
    totalCount++;
    const data = doc.data();

    if (!data.serviceId || data.serviceId !== doc.id) invalidId.push(doc.id);
    if (!data.name || typeof data.name !== 'string' || data.name.trim() === '') {
      missingName.push(doc.id);
    } else {
      const normalized = data.name.trim().toLowerCase();
      if (seenNames.has(normalized)) duplicateNames.push(data.name);
      seenNames.add(normalized);
    }

    if (!data.categoryId || !validCategoryIds.has(data.categoryId)) {
      invalidCategoryRefs.push(`${doc.id} (${data.categoryId})`);
    }
    if (data.active !== undefined && typeof data.active !== 'boolean') {
      typeViolations.push(`${doc.id} (active should be boolean)`);
    }
    if (data.basePrice !== undefined && data.basePrice !== null && typeof data.basePrice !== 'number') {
      typeViolations.push(`${doc.id} (basePrice should be number)`);
    }

    for (const key of Object.keys(data)) {
      if (!expectedFields.has(key)) unexpectedFields.push(`${doc.id} (${key})`);
    }
  });

  const passed =
    invalidId.length === 0 &&
    missingName.length === 0 &&
    duplicateNames.length === 0 &&
    invalidCategoryRefs.length === 0 &&
    typeViolations.length === 0 &&
    unexpectedFields.length === 0;

  console.log('--- VERIFICATION REPORT: Services ---');
  console.log(`Collection checked: services`);
  console.log(`Total service count: ${totalCount}`);
  console.log(`Invalid/missing serviceId: ${invalidId.length > 0 ? invalidId.join(', ') : 'None'}`);
  console.log(`Missing names: ${missingName.length > 0 ? missingName.join(', ') : 'None'}`);
  console.log(`Duplicate service names: ${duplicateNames.length > 0 ? duplicateNames.join(', ') : 'None'}`);
  console.log(`Invalid category references: ${invalidCategoryRefs.length > 0 ? invalidCategoryRefs.join(', ') : 'None'}`);
  console.log(`Schema/type violations: ${typeViolations.length > 0 ? typeViolations.join(', ') : 'None'}`);
  console.log(`Unexpected fields: ${unexpectedFields.length > 0 ? unexpectedFields.join(', ') : 'None'}`);
  console.log(`Overall status: ${formatOverallStatus(passed, totalCount)}`);

  process.exit(passed ? 0 : 1);
}

verifyServices().catch((err) => {
  console.error('Fatal verification error:', err);
  process.exit(1);
});
