import { Timestamp } from 'firebase-admin/firestore';
import { db } from '../config/firebase';

const now = Timestamp.now();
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

function stripTags(str: string): string {
  return unescapeXml(str.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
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

function extractMeta(html: string, prop: string): string | null {
  const m =
    html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']+)["']`, 'i')) ||
    html.match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${prop}["']`, 'i'));
  return m ? unescapeXml(m[1]).trim() : null;
}

function extractH1(html: string): string | null {
  const m = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  return m ? stripTags(m[1]) : null;
}

function parsePriceNumber(priceStr?: string | number | null): number | undefined {
  if (typeof priceStr === 'number' && Number.isFinite(priceStr)) return priceStr;
  if (typeof priceStr !== 'string') return undefined;
  const m = priceStr.replace(/,/g, '').match(/\d{3,8}/);
  if (!m) return undefined;
  const num = Number(m[0]);
  return Number.isFinite(num) && num >= 100 ? num : undefined;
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
  coimbatore: { id: 'loc_coimbatore', city: 'Coimbatore', state: 'Tamil Nadu' },
  surat: { id: 'loc_surat', city: 'Surat', state: 'Gujarat' },
  kochi: { id: 'loc_kochi', city: 'Kochi', state: 'Kerala' },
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

const GENERIC_PHONES = [
  '8048192000',
  '8069000000',
  '9967581110',
  '9999999999',
  '8470804805',
  '7409920219',
  '7597282263',
];

function extractPhones(html: string): string[] {
  return [...new Set([...html.matchAll(/(?:\+91[- ]?)?[6-9]\d{9}/g)].map((m) => m[0]))].filter(
    (p) => !GENERIC_PHONES.some((gp) => p.replace(/\D/g, '').endsWith(gp))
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

function collectImages(bizImage: any, html: string, cdnFilter?: RegExp): string[] {
  const set = new Set<string>();
  const add = (u: string) => {
    if (!u || typeof u !== 'string' || !u.startsWith('http')) return;
    if (/logo|icon|favicon|avatar|placeholder|sprite/i.test(u)) return;
    if (cdnFilter && !cdnFilter.test(u)) return;
    set.add(u);
  };
  if (Array.isArray(bizImage)) bizImage.forEach(add);
  else if (typeof bizImage === 'string') add(bizImage);

  const og = extractMeta(html, 'og:image');
  if (og) add(og);

  for (const m of html.matchAll(/https:\/\/[^"'\s<>]+\.(?:jpg|jpeg|png|webp)(?:\?\d+)?/gi)) {
    add(m[0]);
    if (set.size >= 8) break;
  }
  return [...set].slice(0, 8);
}

export async function ingestDeepQuality() {
  const writer = db.bulkWriter();
  const seenLocations = new Map<string, { city: string; state: string }>();
  let totalVenues = 0;
  let totalVendors = 0;

  const trackLocation = (loc: { locationId: string; city: string; state: string }) => {
    if (!seenLocations.has(loc.locationId)) {
      seenLocations.set(loc.locationId, { city: loc.city, state: loc.state });
    }
  };

  // ── 1. VENUELOOK.COM (High-detail EventVenue JSON-LD: capacity, priceRange, 5-8 photos, address) ──
  const vlSitemaps: Array<{ url: string; skip: number; limit: number }> = [
    { url: 'https://www.venuelook.com/sitemap/venues-sitemap.xml', skip: 3000, limit: 3000 },
    { url: 'https://www.venuelook.com/sitemap/venues-sitemap3.xml', skip: 0, limit: 1200 },
    { url: 'https://www.venuelook.com/sitemap/venues-sitemap4.xml', skip: 0, limit: 1200 },
  ];

  for (const sm of vlSitemaps) {
    console.log(`\n[VenueLook] Fetching ${sm.url}...`);
    const xml = await fetchText(sm.url, SITEMAP_TIMEOUT_MS);
    if (!xml) continue;
    const allVl = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => unescapeXml(m[1]));
    const priorityVl = allVl.filter((u) =>
      /\/(raipur|mumbai|bangalore|bengaluru|delhi|jaipur|goa|hyderabad|pune|chandigarh|kolkata|ahmedabad|chennai)\//i.test(u)
    );
    const targetVl = priorityVl.slice(sm.skip, sm.skip + sm.limit);
    console.log(`  Found ${priorityVl.length} priority URLs -> processing ${targetVl.length} (offset ${sm.skip})`);

    let vlCount = 0;
    await runPool(targetVl, 20, async (url) => {
      const html = await fetchText(url);
      if (!html) return;
      const lds = extractLdJsonBlocks(html);
      const biz = lds.find((b) =>
        ['EventVenue', 'Hotel', 'Place', 'LocalBusiness', 'Restaurant'].includes(b['@type'])
      );
      if (!biz || !biz.name) return;

      const imgs = collectImages(biz.image, html, /venuelook\.com/i);
      if (imgs.length === 0) return; // quality gate: require real images

      const slugMatch = url.match(/\/([^/?#]+)$/);
      const rawSlug = slugMatch ? slugMatch[1] : slugify(biz.name);
      const addr = biz.address || {};
      const loc = detectLocation(url, addr.addressLocality || '', addr.addressRegion || '');
      trackLocation(loc);

      const phones = extractPhones(html);
      const phone = biz.telephone || phones[0];
      const fullAddr = [addr.streetAddress, addr.addressLocality, addr.addressRegion, addr.postalCode]
        .filter(Boolean)
        .join(', ');
      const cap = biz.maximumAttendeeCapacity ? Number(biz.maximumAttendeeCapacity) : 350;
      const priceFrom = parsePriceNumber(biz.priceRange);
      const rating = biz.aggregateRating?.ratingValue ? Number(biz.aggregateRating.ratingValue) : undefined;

      const venueId = `v_vl_${slugify(rawSlug).slice(0, 52)}`;
      writer.set(
        db.collection('venues').doc(venueId),
        {
          venueId,
          name: biz.name,
          description: (biz.description || `${biz.name} — ${fullAddr || loc.city}`).slice(0, 1200),
          venueTypeId: /resort/i.test(biz.name) ? 'vt_resort' : /lawn|farm/i.test(biz.name) ? 'vt_lawn' : 'vt_banquet_hall',
          locationId: loc.locationId,
          city: loc.city,
          ...(fullAddr ? { address: fullAddr } : {}),
          ...(addr.postalCode ? { pincode: addr.postalCode } : {}),
          capacity: Number.isFinite(cap) && cap > 0 ? cap : 350,
          ...(priceFrom ? { priceFrom } : {}),
          ...(biz.priceRange ? { priceRange: String(biz.priceRange) } : {}),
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
    console.log(`  ✅ VenueLook deep venues ingested: ${vlCount}`);
  }

  // ── 2. WEDDINGBAZAAR.COM (Smaller batches & low concurrency to avoid WAF rate-limits) ──
  const wbSitemaps: Array<{ url: string; categoryId: string; skip: number; limit: number }> = [
    { url: 'https://www.weddingbazaar.com/sitemap/photographersitemap.xml', categoryId: 'cat_photography', skip: 1000, limit: 450 },
    { url: 'https://www.weddingbazaar.com/sitemap/weddingplannersitemap.xml', categoryId: 'cat_planners', skip: 1200, limit: 450 },
    { url: 'https://www.weddingbazaar.com/sitemap/weddingdecoratorsitemap.xml', categoryId: 'cat_decor', skip: 1200, limit: 450 },
  ];

  for (const sm of wbSitemaps) {
    console.log(`\n[WeddingBazaar] Fetching: ${sm.url}`);
    const xml = await fetchText(sm.url, SITEMAP_TIMEOUT_MS);
    if (!xml) {
      console.log('  ⚠️ Skipped');
      continue;
    }
    const allUrls = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => unescapeXml(m[1]));
    const targetUrls = allUrls.slice(sm.skip, sm.skip + sm.limit);
    console.log(`  Found ${allUrls.length} URLs -> processing ${targetUrls.length} (offset ${sm.skip})`);

    let count = 0;
    await runPool(targetUrls, 5, async (url) => {
      const html = await fetchText(url);
      if (!html) return;
      const lds = extractLdJsonBlocks(html);
      const biz = lds.find((b) =>
        ['ProfessionalService', 'LocalBusiness', 'EventVenue', 'Hotel', 'Place'].includes(b['@type'])
      );

      // HTML / OpenGraph fallback when JSON-LD is absent (e.g. caterersitemap)
      const h1 = extractH1(html);
      const ogTitle = extractMeta(html, 'og:title')?.split('|')[0]?.split('-')[0]?.trim();
      const rawName = biz?.name || h1 || ogTitle;
      if (!rawName || rawName.length < 3 || /weddingbazaar/i.test(rawName)) return;

      const imgs = collectImages(biz?.image, html, /weddingbazaar\.com/i);
      if (imgs.length === 0) return; // quality gate: require real images

      const slugMatch = url.match(/\/([^/?#]+)$/);
      const rawSlug = slugMatch ? slugMatch[1] : slugify(rawName);
      const addr = biz?.address || {};
      const cityFromUrl = url.split('/')[4] || '';
      const loc = detectLocation(url, addr.addressLocality || cityFromUrl, addr.addressRegion || '');
      trackLocation(loc);

      const phones = extractPhones(html);
      const emails = extractEmails(html);
      const phone = biz?.telephone || phones[0];
      const email = biz?.email || emails[0];
      const fullAddr = [addr.streetAddress, addr.addressLocality || loc.city, addr.addressRegion, addr.postalCode]
        .filter(Boolean)
        .join(', ');
      const desc = biz?.description || extractMeta(html, 'og:description') || `${rawName} — Verified event specialist in ${loc.city}.`;
      const rating = biz?.aggregateRating?.ratingValue ? Number(biz.aggregateRating.ratingValue) : undefined;
      const priceFrom = parsePriceNumber(biz?.priceRange);

      const vendorId = `vend_wb_${slugify(rawSlug).slice(0, 50)}`;
      writer.set(
        db.collection('vendors').doc(vendorId),
        {
          vendorId,
          userId: 'system_seed',
          businessName: rawName,
          ownerName: rawName,
          description: desc.slice(0, 1000),
          categoryIds: [sm.categoryId],
          locationId: loc.locationId,
          city: loc.city,
          ...(fullAddr ? { address: fullAddr } : {}),
          ...(addr.postalCode ? { pincode: addr.postalCode } : {}),
          ...(phone ? { phone } : {}),
          ...(email ? { email } : {}),
          ...(priceFrom ? { priceFrom } : {}),
          portfolioImages: imgs,
          ...(rating ? { rating } : {}),
          pricingModel: sm.categoryId === 'cat_catering' ? 'per_plate' : 'quote',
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
    console.log(`  ✅ ${sm.categoryId} deep vendors ingested: ${count}`);
  }

  // ── 3. Ensure all discovered locations exist ──────────────────────────────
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
  console.log(`\n🎉 DEEP QUALITY INGESTION COMPLETE! Added/Enriched ${totalVenues} venues, ${totalVendors} vendors, and ${seenLocations.size} locations.`);
}

ingestDeepQuality()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('❌ Deep ingestion failed:', err);
    process.exit(1);
  });
