import { Timestamp } from 'firebase-admin/firestore';
import { db } from '../config/firebase';

const now = Timestamp.now();
const CONCURRENCY = 12;
const SITEMAP_TIMEOUT_MS = 35000;
const PAGE_TIMEOUT_MS = 15000;

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);
}

function unescapeXml(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

async function fetchText(url: string, timeoutMs = PAGE_TIMEOUT_MS, retries = 1): Promise<string | null> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        },
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) {
        if (res.status >= 500 && attempt < retries) continue;
        return null;
      }
      return await res.text();
    } catch {
      if (attempt === retries) return null;
    }
  }
  return null;
}

async function runPool<T>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<void>
): Promise<void> {
  let cursor = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (true) {
      const idx = cursor++;
      if (idx >= items.length) break;
      await worker(items[idx], idx);
    }
  });
  await Promise.all(runners);
}

function extractLdJsonBlocks(html: string): any[] {
  const blocks: any[] = [];
  for (const m of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/g)) {
    try {
      const parsed = JSON.parse(m[1]);
      if (Array.isArray(parsed)) blocks.push(...parsed);
      else blocks.push(parsed);
    } catch {
      // ignore malformed ld+json
    }
  }
  return blocks;
}

const CITY_MAP: Record<string, { id: string; city: string; state: string }> = {
  raipur: { id: 'loc_raipur', city: 'Raipur', state: 'Chhattisgarh' },
  bilaspur: { id: 'loc_bilaspur', city: 'Bilaspur', state: 'Chhattisgarh' },
  bhilai: { id: 'loc_bhilai', city: 'Bhilai', state: 'Chhattisgarh' },
  durg: { id: 'loc_durg', city: 'Durg', state: 'Chhattisgarh' },
  mumbai: { id: 'loc_mumbai', city: 'Mumbai', state: 'Maharashtra' },
  pune: { id: 'loc_pune', city: 'Pune', state: 'Maharashtra' },
  nagpur: { id: 'loc_nagpur', city: 'Nagpur', state: 'Maharashtra' },
  bangalore: { id: 'loc_bengaluru', city: 'Bengaluru', state: 'Karnataka' },
  bengaluru: { id: 'loc_bengaluru', city: 'Bengaluru', state: 'Karnataka' },
  delhi: { id: 'loc_delhi', city: 'Delhi', state: 'Delhi' },
  'new-delhi': { id: 'loc_delhi', city: 'Delhi', state: 'Delhi' },
  gurgaon: { id: 'loc_gurugram', city: 'Gurugram', state: 'Haryana' },
  gurugram: { id: 'loc_gurugram', city: 'Gurugram', state: 'Haryana' },
  noida: { id: 'loc_noida', city: 'Noida', state: 'Uttar Pradesh' },
  hyderabad: { id: 'loc_hyderabad', city: 'Hyderabad', state: 'Telangana' },
  jaipur: { id: 'loc_jaipur', city: 'Jaipur', state: 'Rajasthan' },
  udaipur: { id: 'loc_udaipur', city: 'Udaipur', state: 'Rajasthan' },
  goa: { id: 'loc_goa', city: 'Goa', state: 'Goa' },
  ahmedabad: { id: 'loc_ahmedabad', city: 'Ahmedabad', state: 'Gujarat' },
  chandigarh: { id: 'loc_chandigarh', city: 'Chandigarh', state: 'Chandigarh' },
  kolkata: { id: 'loc_kolkata', city: 'Kolkata', state: 'West Bengal' },
  chennai: { id: 'loc_chennai', city: 'Chennai', state: 'Tamil Nadu' },
  indore: { id: 'loc_indore', city: 'Indore', state: 'Madhya Pradesh' },
  lucknow: { id: 'loc_lucknow', city: 'Lucknow', state: 'Uttar Pradesh' },
};

function detectLocation(url: string, fallbackCity = '', fallbackState = ''): { locationId: string; city: string; state: string } {
  const hay = `${url} ${fallbackCity}`.toLowerCase();
  for (const [key, val] of Object.entries(CITY_MAP)) {
    if (hay.includes(key)) return { locationId: val.id, city: val.city, state: val.state };
  }
  const cleanCity = fallbackCity.trim();
  if (cleanCity) {
    return { locationId: `loc_${slugify(cleanCity)}`, city: cleanCity, state: fallbackState || 'India' };
  }
  return { locationId: 'loc_india', city: 'India', state: 'India' };
}

function extractPhones(html: string): string[] {
  return [
    ...new Set([...html.matchAll(/(?:\+91[- ]?)?[6-9]\d{9}/g)].map((m) => m[0])),
  ].filter(
    (p) =>
      !p.includes('8048192000') &&
      !p.includes('8069000000') &&
      !p.includes('9967581110') &&
      !p.includes('9999999999')
  );
}

function extractEmails(html: string): string[] {
  return [
    ...new Set([...html.matchAll(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g)].map((m) => m[0].toLowerCase())),
  ].filter(
    (e) =>
      !e.includes('weddingbazaar') &&
      !e.includes('venuelook') &&
      !e.includes('bookeventz') &&
      !e.includes('example.com') &&
      !e.includes('sentry') &&
      !e.endsWith('.png') &&
      !e.endsWith('.jpg')
  );
}

export async function ingestMassLeads() {
  const writer = db.bulkWriter();
  const seenLocations = new Map<string, { city: string; state: string }>();
  let totalVenues = 0;
  let totalVendors = 0;

  const trackLocation = (loc: { locationId: string; city: string; state: string }) => {
    if (!seenLocations.has(loc.locationId)) {
      seenLocations.set(loc.locationId, { city: loc.city, state: loc.state });
    }
  };

  // ── 1. BOOKEVENTZ.COM (Fast ItemList + Detail Pages across India) ───────────
  const beSitemaps: Array<{ url: string; isVendor?: boolean; limit: number }> = [
    { url: 'https://www.bookeventz.com/sitemap-mumbai.xml', limit: 250 },
    { url: 'https://www.bookeventz.com/sitemap-delhi.xml', limit: 250 },
    { url: 'https://www.bookeventz.com/sitemap-bangalore.xml', limit: 250 },
    { url: 'https://www.bookeventz.com/sitemap-hyderabad.xml', limit: 200 },
    { url: 'https://www.bookeventz.com/sitemap-ahmedabad.xml', limit: 150 },
    { url: 'https://www.bookeventz.com/sitemap-chandigarh.xml', limit: 150 },
    { url: 'https://www.bookeventz.com/sitemap-kolkata.xml', limit: 150 },
    { url: 'https://www.bookeventz.com/sitemap-chennai.xml', limit: 150 },
    { url: 'https://www.bookeventz.com/sitemap-tier2citiesindia-0.xml', limit: 250 },
    { url: 'https://www.bookeventz.com/sitemap-mumbai-vendors.xml', isVendor: true, limit: 250 },
    { url: 'https://www.bookeventz.com/sitemap-delhi-vendors.xml', isVendor: true, limit: 250 },
    { url: 'https://www.bookeventz.com/sitemap-bangalore-vendors.xml', isVendor: true, limit: 250 },
  ];

  const seenBeIds = new Set<string>();
  for (const sm of beSitemaps) {
    console.log(`\n[BookEventz] Fetching: ${sm.url}`);
    const xml = await fetchText(sm.url, SITEMAP_TIMEOUT_MS);
    if (!xml) {
      console.log('  ⚠️ Skipped');
      continue;
    }
    const allUrls = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => unescapeXml(m[1]));
    const targetUrls = allUrls.slice(0, sm.limit);
    console.log(`  Found ${allUrls.length} URLs -> scanning ${targetUrls.length}`);

    let batchCount = 0;
    await runPool(targetUrls, CONCURRENCY, async (url) => {
      const html = await fetchText(url);
      if (!html) return;
      const lds = extractLdJsonBlocks(html);
      const phones = extractPhones(html);
      const emails = extractEmails(html);

      // Extract ItemList entries (each listing page yields 10-25 real venues/vendors!)
      for (const block of lds) {
        if (block['@type'] === 'ItemList' && Array.isArray(block.itemListElement)) {
          for (const item of block.itemListElement) {
            const name = item?.name;
            const itemUrl = item?.url || url;
            if (!name || typeof name !== 'string') continue;
            const slug = slugify(itemUrl.split('/').filter(Boolean).pop() || name);
            if (!slug) continue;
            const loc = detectLocation(itemUrl);
            trackLocation(loc);
            const imgs = typeof item.image === 'string' && item.image.startsWith('http') ? [item.image] : [];

            if (sm.isVendor) {
              const vendorId = `vend_be_${slug.slice(0, 50)}`;
              if (seenBeIds.has(vendorId)) continue;
              seenBeIds.add(vendorId);
              writer.set(
                db.collection('vendors').doc(vendorId),
                {
                  vendorId,
                  userId: 'system_seed',
                  businessName: name,
                  ownerName: name,
                  description: `${name} — Verified event specialist in ${loc.city}.`,
                  categoryIds: ['cat_planners'],
                  locationId: loc.locationId,
                  city: loc.city,
                  ...(phones[0] ? { phone: phones[0] } : {}),
                  ...(emails[0] ? { email: emails[0] } : {}),
                  portfolioImages: imgs,
                  pricingModel: 'quote',
                  sourceUrl: itemUrl,
                  source: 'bookeventz',
                  verified: true,
                  status: 'active',
                  createdAt: now,
                },
                { merge: true }
              );
              totalVendors++;
              batchCount++;
            } else {
              const venueId = `v_be_${slug.slice(0, 52)}`;
              if (seenBeIds.has(venueId)) continue;
              seenBeIds.add(venueId);
              writer.set(
                db.collection('venues').doc(venueId),
                {
                  venueId,
                  name,
                  description: `${name} — Event venue in ${loc.city}.`,
                  venueTypeId: /resort/i.test(name) ? 'vt_resort' : /lawn/i.test(name) ? 'vt_lawn' : 'vt_banquet_hall',
                  locationId: loc.locationId,
                  city: loc.city,
                  capacity: 300,
                  amenities: [],
                  images: imgs,
                  ...(phones[0] ? { contactPhone: phones[0] } : {}),
                  sourceUrl: itemUrl,
                  source: 'bookeventz',
                  status: 'active',
                  verified: true,
                  createdAt: now,
                },
                { merge: true }
              );
              totalVenues++;
              batchCount++;
            }
          }
        }
      }
    });
    console.log(`  ✅ BookEventz extracted: ${batchCount}`);
  }

  // ── 2. VENUELOOK.COM (Priority Pan-India Venues) ──────────────────────────
  console.log('\n[VenueLook] Fetching venues-sitemap.xml...');
  const vlXml = await fetchText('https://www.venuelook.com/sitemap/venues-sitemap.xml', SITEMAP_TIMEOUT_MS);
  if (vlXml) {
    const allVl = [...vlXml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => unescapeXml(m[1]));
    const priorityVl = allVl.filter((u) =>
      /\/(raipur|mumbai|bangalore|bengaluru|delhi|jaipur|goa|hyderabad|pune|chandigarh|kolkata)\//i.test(u)
    );
    const targetVl = priorityVl.slice(0, 1200);
    console.log(`  Found ${allVl.length} total (${priorityVl.length} priority) -> processing ${targetVl.length}`);

    let vlCount = 0;
    await runPool(targetVl, CONCURRENCY, async (url) => {
      const html = await fetchText(url);
      if (!html) return;
      const lds = extractLdJsonBlocks(html);
      const biz = lds.find((b) =>
        ['EventVenue', 'Hotel', 'Place', 'LocalBusiness', 'Restaurant'].includes(b['@type'])
      );
      if (!biz || !biz.name) return;

      const slugMatch = url.match(/\/([^/?#]+)$/);
      const rawSlug = slugMatch ? slugMatch[1] : slugify(biz.name);
      const addr = biz.address || {};
      const loc = detectLocation(url, addr.addressLocality || '', addr.addressRegion || '');
      trackLocation(loc);

      const imgs = Array.isArray(biz.image)
        ? biz.image.filter((x: any) => typeof x === 'string').slice(0, 6)
        : typeof biz.image === 'string'
        ? [biz.image]
        : [];
      const phones = extractPhones(html);
      const phone = biz.telephone || phones[0];
      const fullAddr = [addr.streetAddress, addr.addressLocality, addr.addressRegion].filter(Boolean).join(', ');
      const rating = biz.aggregateRating?.ratingValue ? Number(biz.aggregateRating.ratingValue) : undefined;

      const venueId = `v_vl_${slugify(rawSlug).slice(0, 52)}`;
      writer.set(
        db.collection('venues').doc(venueId),
        {
          venueId,
          name: biz.name,
          description: (biz.description || `${biz.name}`).slice(0, 1200),
          venueTypeId: /resort/i.test(biz.name) ? 'vt_resort' : /lawn/i.test(biz.name) ? 'vt_lawn' : 'vt_banquet_hall',
          locationId: loc.locationId,
          city: loc.city,
          ...(fullAddr ? { address: fullAddr } : {}),
          capacity: 350,
          amenities: [],
          images: imgs,
          ...(rating ? { rating } : {}),
          ...(phone ? { contactPhone: phone } : {}),
          sourceUrl: url,
          source: 'venuelook',
          status: 'active',
          verified: true,
          createdAt: now,
        },
        { merge: true }
      );
      totalVenues++;
      vlCount++;
    });
    console.log(`  ✅ VenueLook venues ingested: ${vlCount}`);
  }

  // ── 3. WEDDINGBAZAAR.COM (Moderate concurrency so zero rate-limiting) ───────
  const wbSitemaps: Array<{ url: string; categoryId: string; limit: number }> = [
    { url: 'https://www.weddingbazaar.com/sitemap/caterersitemap.xml', categoryId: 'cat_catering', limit: 600 },
    { url: 'https://www.weddingbazaar.com/sitemap/weddingplannersitemap.xml', categoryId: 'cat_planners', limit: 600 },
    { url: 'https://www.weddingbazaar.com/sitemap/weddingdecoratorsitemap.xml', categoryId: 'cat_decor', limit: 600 },
    { url: 'https://www.weddingbazaar.com/sitemap/djsitemap.xml', categoryId: 'cat_dj', limit: 311 },
  ];

  for (const sm of wbSitemaps) {
    console.log(`\n[WeddingBazaar] Fetching: ${sm.url}`);
    const xml = await fetchText(sm.url, SITEMAP_TIMEOUT_MS);
    if (!xml) {
      console.log('  ⚠️ Skipped');
      continue;
    }
    const allUrls = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => unescapeXml(m[1]));
    const targetUrls = allUrls.slice(0, sm.limit);
    console.log(`  Found ${allUrls.length} URLs -> processing ${targetUrls.length}`);

    let count = 0;
    await runPool(targetUrls, 8, async (url) => {
      const html = await fetchText(url);
      if (!html) return;
      const lds = extractLdJsonBlocks(html);
      const biz = lds.find((b) =>
        ['ProfessionalService', 'LocalBusiness', 'EventVenue', 'Hotel', 'Place'].includes(b['@type'])
      );
      if (!biz || !biz.name) return;

      const slugMatch = url.match(/\/([^/?#]+)$/);
      const rawSlug = slugMatch ? slugMatch[1] : slugify(biz.name);
      const addr = biz.address || {};
      const loc = detectLocation(url, addr.addressLocality || '', addr.addressRegion || '');
      trackLocation(loc);

      const imgs = Array.isArray(biz.image)
        ? biz.image.filter((x: any) => typeof x === 'string').slice(0, 6)
        : typeof biz.image === 'string'
        ? [biz.image]
        : [];
      const phones = extractPhones(html);
      const emails = extractEmails(html);
      const phone = biz.telephone || phones[0];
      const email = biz.email || emails[0];
      const fullAddr = [addr.streetAddress, addr.addressLocality, addr.addressRegion, addr.postalCode]
        .filter(Boolean)
        .join(', ');
      const rating = biz.aggregateRating?.ratingValue ? Number(biz.aggregateRating.ratingValue) : undefined;

      const vendorId = `vend_wb_${slugify(rawSlug).slice(0, 50)}`;
      writer.set(
        db.collection('vendors').doc(vendorId),
        {
          vendorId,
          userId: 'system_seed',
          businessName: biz.name,
          ownerName: biz.name,
          description: (biz.description || `${biz.name}`).slice(0, 1000),
          categoryIds: [sm.categoryId],
          locationId: loc.locationId,
          city: loc.city,
          ...(fullAddr ? { address: fullAddr } : {}),
          ...(addr.postalCode ? { pincode: addr.postalCode } : {}),
          ...(phone ? { phone } : {}),
          ...(email ? { email } : {}),
          portfolioImages: imgs,
          ...(rating ? { rating } : {}),
          pricingModel: 'quote',
          sourceUrl: url,
          source: 'weddingbazaar',
          verified: true,
          status: 'active',
          createdAt: now,
        },
        { merge: true }
      );
      totalVendors++;
      count++;
    });
    console.log(`  ✅ ${sm.categoryId} ingested: ${count}`);
  }

  // ── 4. Ensure all discovered locations exist ──────────────────────────────
  for (const [locationId, info] of seenLocations.entries()) {
    writer.set(
      db.collection('locations').doc(locationId),
      {
        locationId,
        city: info.city,
        state: info.state,
        country: 'India',
        active: true,
        timezone: 'Asia/Kolkata',
        createdAt: now,
      },
      { merge: true }
    );
  }

  await writer.close();
  console.log(`\n🎉 MASS INGESTION COMPLETE! Added/Updated ${totalVenues} venues, ${totalVendors} vendors, and ${seenLocations.size} locations.`);
}

ingestMassLeads()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('❌ Mass ingestion failed:', err);
    process.exit(1);
  });
