import { Timestamp } from 'firebase-admin/firestore';
import { db } from '../config/firebase';

const now = Timestamp.now();
const CONCURRENCY = 35;
const TIMEOUT_MS = 12000;

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);
}

async function fetchText(url: string, retries = 1): Promise<string | null> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; EventologyCatalogSync/1.0)' },
        signal: AbortSignal.timeout(TIMEOUT_MS),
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
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try {
      blocks.push(JSON.parse(m[1]));
    } catch {
      // ignore malformed ld+json
    }
  }
  return blocks;
}

function detectPriorityLocationId(url: string, fallbackCity = ''): string {
  const u = `${url} ${fallbackCity}`.toLowerCase();
  if (u.includes('raipur')) return 'loc_raipur';
  if (u.includes('bilaspur')) return 'loc_bilaspur';
  if (u.includes('bhilai')) return 'loc_bhilai';
  if (u.includes('durg')) return 'loc_durg';
  if (u.includes('mumbai')) return 'loc_mumbai';
  if (u.includes('bangalore') || u.includes('bengaluru')) return 'loc_bengaluru';
  if (u.includes('new-delhi') || u.includes('delhi')) return 'loc_delhi';
  if (u.includes('gurgaon') || u.includes('gurugram')) return 'loc_gurugram';
  if (u.includes('noida')) return 'loc_noida';
  return fallbackCity ? `loc_${slugify(fallbackCity)}` : 'loc_india';
}

const PRIORITY_MATCH = /\/(raipur|chhattisgarh|bilaspur|bhilai|durg|mumbai|bangalore|bengaluru|delhi|delhi-ncr|gurgaon|gurugram|noida)\//i;

export async function ingestRegionalAndVendors() {
  const writer = db.bulkWriter();
  let totalVenues = 0;
  let totalVendors = 0;

  // ── 1. WEDDINGBAZAAR.COM (Priority: Raipur/Chhattisgarh, Mumbai, Bengaluru, Delhi NCR) ──
  const wbSitemaps: Array<{ url: string; categoryId: string; isVenue?: boolean; limit: number }> = [
    { url: 'https://www.weddingbazaar.com/sitemap/venuesitemap1.xml', categoryId: 'cat_planners', isVenue: true, limit: 600 },
    { url: 'https://www.weddingbazaar.com/sitemap/photographersitemap.xml', categoryId: 'cat_photography', limit: 450 },
    { url: 'https://www.weddingbazaar.com/sitemap/caterersitemap.xml', categoryId: 'cat_catering', limit: 450 },
    { url: 'https://www.weddingbazaar.com/sitemap/weddingplannersitemap.xml', categoryId: 'cat_planners', limit: 450 },
    { url: 'https://www.weddingbazaar.com/sitemap/weddingdecoratorsitemap.xml', categoryId: 'cat_decor', limit: 450 },
    { url: 'https://www.weddingbazaar.com/sitemap/djsitemap.xml', categoryId: 'cat_av_sound', limit: 350 },
    { url: 'https://www.weddingbazaar.com/sitemap/makeupartistsitemap.xml', categoryId: 'cat_makeup_beauty', limit: 350 },
    { url: 'https://www.weddingbazaar.com/sitemap/mehndiartistsitemap.xml', categoryId: 'cat_mehendi', limit: 300 },
    { url: 'https://www.weddingbazaar.com/sitemap/choreographersitemap.xml', categoryId: 'cat_choreography', limit: 300 },
    { url: 'https://www.weddingbazaar.com/sitemap/entertainersitemap.xml', categoryId: 'cat_entertainment', limit: 300 },
    { url: 'https://www.weddingbazaar.com/sitemap/weddinginvitesitemap.xml', categoryId: 'cat_invitations', limit: 250 },
    { url: 'https://www.weddingbazaar.com/sitemap/carsitemap.xml', categoryId: 'cat_transport', limit: 250 },
  ];

  for (const sm of wbSitemaps) {
    console.log(`Fetching WeddingBazaar sitemap: ${sm.url}`);
    const xml = await fetchText(sm.url);
    if (!xml) continue;
    const allUrls = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);

    // Always include ALL Raipur/Chhattisgarh URLs first, then fill up to limit with Mumbai/Bengaluru/Delhi
    const raipurUrls = allUrls.filter((u) => /\/(raipur|chhattisgarh|bilaspur|bhilai|durg)\//i.test(u));
    const metroUrls = allUrls.filter(
      (u) => !/\/(raipur|chhattisgarh|bilaspur|bhilai|durg)\//i.test(u) && PRIORITY_MATCH.test(u)
    );
    const targetUrls = [...raipurUrls, ...metroUrls.slice(0, Math.max(0, sm.limit - raipurUrls.length))];
    console.log(`  Selected ${targetUrls.length} URLs (${raipurUrls.length} Chhattisgarh, ${targetUrls.length - raipurUrls.length} Mumbai/Bengaluru/Delhi)`);

    let catCount = 0;
    await runPool(targetUrls, CONCURRENCY, async (url) => {
      const html = await fetchText(url);
      if (!html) return;

      const lds = extractLdJsonBlocks(html);
      const biz = lds.find((b) =>
        ['ProfessionalService', 'LocalBusiness', 'EventVenue', 'Hotel', 'Place'].includes(b['@type'])
      );
      if (!biz || !biz.name) return;

      const slugMatch = url.match(/\/([^/?#]+)$/);
      const rawSlug = slugMatch ? slugMatch[1] : slugify(biz.name);
      const locId = detectPriorityLocationId(url, biz.address?.addressLocality || '');

      const imgs = Array.isArray(biz.image)
        ? biz.image.filter((x: any) => typeof x === 'string').slice(0, 6)
        : typeof biz.image === 'string'
        ? [biz.image]
        : [];

      const phones = [
        ...new Set([...html.matchAll(/(?:\+91[- ]?)?[6-9]\d{9}/g)].map((m) => m[0])),
      ].filter((p) => !p.includes('8048192000') && !p.includes('8069000000'));

      const addr = biz.address || {};
      const fullAddr = [addr.streetAddress, addr.addressLocality, addr.addressRegion, addr.postalCode]
        .filter(Boolean)
        .join(', ');

      const rating = biz.aggregateRating?.ratingValue ? Number(biz.aggregateRating.ratingValue) : undefined;

      if (sm.isVenue) {
        const venueId = `v_wb_${slugify(rawSlug).slice(0, 52)}`;
        writer.set(
          db.collection('venues').doc(venueId),
          {
            venueId,
            name: biz.name,
            description: (biz.description || `${biz.name}`).slice(0, 1200),
            venueTypeId: /resort/i.test(biz.name) ? 'vt_resort' : /lawn/i.test(biz.name) ? 'vt_lawn' : 'vt_banquet_hall',
            locationId: locId,
            ...(fullAddr ? { address: fullAddr } : {}),
            ...(addr.postalCode ? { pincode: addr.postalCode } : {}),
            capacity: 350,
            amenities: [],
            images: imgs,
            ...(rating ? { rating } : {}),
            ...(biz.telephone || phones[0] ? { contactPhone: biz.telephone || phones[0] } : {}),
            sourceUrl: url,
            source: 'weddingbazaar',
            status: 'active',
            verified: true,
            createdAt: now,
          },
          { merge: true }
        );
        totalVenues++;
      } else {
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
            locationId: locId,
            ...(fullAddr ? { address: fullAddr } : {}),
            ...(addr.postalCode ? { pincode: addr.postalCode } : {}),
            ...(biz.telephone || phones[0] ? { phone: biz.telephone || phones[0] } : {}),
            ...(biz.email ? { email: biz.email } : {}),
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
      }
      catCount++;
    });
    console.log(`  ✅ ${sm.categoryId} ingested: ${catCount}`);
  }

  // ── 2. VENUELOOK.COM (Raipur, Mumbai, Bangalore, Delhi) ──────────────────
  const vlCities = ['raipur', 'mumbai', 'bangalore', 'delhi'];
  const vlCats = ['banquet-halls', 'party-lawns', 'resorts', 'hotels', 'conference-halls', 'wedding-venues'];
  const vlDetailUrls = new Set<string>();

  for (const city of vlCities) {
    for (const cat of vlCats) {
      const listUrl = `https://www.venuelook.com/${city}/${cat}`;
      const html = await fetchText(listUrl);
      if (!html) continue;
      const lds = extractLdJsonBlocks(html);
      for (const b of lds) {
        if (b['@type'] === 'ItemList' && Array.isArray(b.itemListElement)) {
          for (const el of b.itemListElement) {
            if (el.url) vlDetailUrls.add(el.url);
          }
        }
      }
    }
  }
  console.log(`VenueLook detail URLs discovered: ${vlDetailUrls.size}`);

  let vlCount = 0;
  await runPool([...vlDetailUrls], CONCURRENCY, async (url) => {
    const html = await fetchText(url);
    if (!html) return;
    const lds = extractLdJsonBlocks(html);
    const venueNode = lds.find((b) =>
      b['@type'] === 'EventVenue' || (Array.isArray(b['@type']) && b['@type'].includes('EventVenue'))
    );
    if (!venueNode || !venueNode.name) return;

    const slugMatch = url.match(/\/([^/?#]+)$/);
    const rawSlug = slugMatch ? slugMatch[1] : slugify(venueNode.name);
    const venueId = `v_vl_${slugify(rawSlug).slice(0, 52)}`;
    const locId = detectPriorityLocationId(url, venueNode.address?.addressLocality || '');

    const imgs = [
      ...new Set(
        [
          ...(Array.isArray(venueNode.image) ? venueNode.image : typeof venueNode.image === 'string' ? [venueNode.image] : []),
          ...[...html.matchAll(/https:\/\/cdn\.venuelook\.com\/uploads\/[^"'\s)]+/g)].map((m) => m[0]),
        ].filter((u) => typeof u === 'string' && /\.(png|jpe?g|webp)/i.test(u))
      ),
    ].slice(0, 6);

    const addr = venueNode.address || {};
    const fullAddr = [addr.streetAddress, addr.addressLocality, addr.addressRegion, addr.postalCode]
      .filter(Boolean)
      .join(', ');

    const capMatch = (venueNode.description || '').match(/(\d+)\s+to\s+(\d+)\s+guests/i);
    const capacity = capMatch ? Number(capMatch[2]) : 300;
    const priceMatch = (venueNode.description || '').match(/Rs\.\s*([\d,]+)/i);
    const priceFrom = priceMatch ? Number(priceMatch[1].replace(/,/g, '')) : undefined;

    writer.set(
      db.collection('venues').doc(venueId),
      {
        venueId,
        name: venueNode.name,
        description: (venueNode.description || '').slice(0, 1200),
        venueTypeId: /resort/i.test(venueNode.name) ? 'vt_resort' : /lawn/i.test(venueNode.name) ? 'vt_lawn' : 'vt_banquet_hall',
        locationId: locId,
        ...(fullAddr ? { address: fullAddr } : {}),
        ...(addr.postalCode ? { pincode: addr.postalCode } : {}),
        capacity,
        ...(priceFrom ? { priceFrom } : {}),
        amenities: [],
        images: imgs,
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
  console.log(`✅ VenueLook done: ${vlCount} venues.`);

  // ── 3. BOOKEVENTZ.COM (Raipur, Mumbai, Bangalore, Delhi) ──────────────────
  let beCount = 0;
  for (const city of ['raipur', 'mumbai', 'bangalore', 'delhi']) {
    const html = await fetchText(`https://www.bookeventz.com/banquets/${city}`);
    if (!html) continue;
    const lds = extractLdJsonBlocks(html);
    const itemList = lds.find((b) => b['@type'] === 'ItemList' && Array.isArray(b.itemListElement));
    if (!itemList) continue;
    for (const el of itemList.itemListElement) {
      if (!el.name || !el.url) continue;
      const slugMatch = el.url.match(/\/([^/?#]+)$/);
      const rawSlug = slugMatch ? slugMatch[1] : slugify(el.name);
      const venueId = `v_be_${slugify(rawSlug).slice(0, 52)}`;
      writer.set(
        db.collection('venues').doc(venueId),
        {
          venueId,
          name: el.name,
          description: `${el.name} banquet & event venue in ${city}.`,
          venueTypeId: 'vt_banquet_hall',
          locationId: detectPriorityLocationId(el.url, city),
          capacity: 300,
          amenities: [],
          images: el.image ? [el.image] : [],
          sourceUrl: el.url,
          source: 'bookeventz',
          status: 'active',
          verified: true,
          createdAt: now,
        },
        { merge: true }
      );
      totalVenues++;
      beCount++;
    }
  }
  console.log(`✅ BookEventz done: ${beCount} venues.`);

  console.log(`Flushing BulkWriter (venues=${totalVenues}, vendors=${totalVendors})...`);
  await writer.close();
  console.log('🎉 Regional & vendor enrichment ingestion complete!');
}

if (require.main === module) {
  ingestRegionalAndVendors()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Regional ingestion failed:', err);
      process.exit(1);
    });
}
