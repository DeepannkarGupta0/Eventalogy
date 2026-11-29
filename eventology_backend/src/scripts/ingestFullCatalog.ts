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

function mapCategorySlug(rawCat: string): string {
  const c = rawCat.toLowerCase();
  if (c.includes('planner') || c.includes('management')) return 'cat_planners';
  if (c.includes('cater')) return 'cat_catering';
  if (c.includes('photo') || c.includes('video')) return 'cat_photography';
  if (c.includes('decor') || c.includes('mandap') || c.includes('floral')) return 'cat_decor';
  if (c.includes('dj') || c.includes('sound') || c.includes('av') || c.includes('light')) return 'cat_av_sound';
  if (c.includes('band') || c.includes('singer') || c.includes('music') || c.includes('artist') || c.includes('entertain')) return 'cat_entertainment';
  if (c.includes('makeup') || c.includes('beauty') || c.includes('bridal')) return 'cat_makeup_beauty';
  if (c.includes('mehendi') || c.includes('mehandi')) return 'cat_mehendi';
  if (c.includes('choreo') || c.includes('dance')) return 'cat_choreography';
  if (c.includes('anchor') || c.includes('emcee')) return 'cat_anchors';
  if (c.includes('tent') || c.includes('rental')) return 'cat_tent_rentals';
  if (c.includes('car') || c.includes('transport') || c.includes('travel')) return 'cat_transport';
  if (c.includes('invit') || c.includes('gift')) return 'cat_invitations';
  if (c.includes('cake') || c.includes('dessert')) return 'cat_cakes_desserts';
  if (c.includes('tech') || c.includes('content') || c.includes('brand')) return 'cat_event_tech';
  if (c.includes('staff') || c.includes('security') || c.includes('valet')) return 'cat_staffing';
  return 'cat_planners';
}

function mapVenueType(text: string): string {
  const t = text.toLowerCase();
  if (t.includes('palace') || t.includes('mahal') || t.includes('fort')) return 'vt_heritage_palace';
  if (t.includes('resort')) return 'vt_resort';
  if (t.includes('convention')) return 'vt_convention_center';
  if (t.includes('lawn') || t.includes('garden')) return 'vt_lawn';
  if (t.includes('villa') || t.includes('homestay') || t.includes('stay')) return 'vt_villa_stay';
  if (t.includes('business hotel')) return 'vt_business_hotel';
  if (t.includes('5 star') || t.includes('5-star') || t.includes('taj ') || t.includes('hyatt') || t.includes('marriott') || t.includes('sofitel') || t.includes('leela') || t.includes('oberoi') || t.includes('itc ')) return 'vt_5star_hotel';
  return 'vt_banquet_hall';
}

export async function ingestFullCatalog() {
  const writer = db.bulkWriter();
  const seenLocations = new Map<string, { city: string; state: string; country: string; lat?: number; lng?: number; pincode?: string }>();

  const registerLocation = (cityRaw?: string, stateRaw?: string, countryRaw = 'India', lat?: number, lng?: number, pincode?: string): string => {
    const city = (cityRaw || '').trim();
    if (!city) return 'loc_india';
    const state = (stateRaw || '').trim();
    const locId = `loc_${slugify(city)}`;
    if (!seenLocations.has(locId)) {
      seenLocations.set(locId, { city, state, country: countryRaw || 'India', lat, lng, pincode });
    } else {
      const existing = seenLocations.get(locId)!;
      if (!existing.state && state) existing.state = state;
      if (!existing.lat && lat) existing.lat = lat;
      if (!existing.lng && lng) existing.lng = lng;
      if (!existing.pincode && pincode) existing.pincode = pincode;
    }
    return locId;
  };

  // ── 1. INGEST SETMYEVENT (5,232 vendors & venues) ─────────────────────────
  console.log('Fetching SetMyEvent vendor sitemap...');
  const smeMapXml = await fetchText('https://setmyevent.com/sitemap.xml?part=vendors');
  const smeUrls = smeMapXml ? [...smeMapXml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]) : [];
  console.log(`Found ${smeUrls.length} SetMyEvent URLs.`);

  let smeVenues = 0;
  let smeVendors = 0;
  let smeProcessed = 0;

  await runPool(smeUrls, CONCURRENCY, async (url) => {
    const html = await fetchText(url);
    smeProcessed++;
    if (!html) return;

    const ldBlocks = extractLdJsonBlocks(html);
    const biz = ldBlocks.find((b) => b['@type'] === 'LocalBusiness');
    const crumbs = ldBlocks.find((b) => b['@type'] === 'BreadcrumbList');
    if (!biz || !biz.name) return;

    const slugMatch = url.match(/\/vendors\/([^/?#]+)/);
    const rawSlug = slugMatch ? slugMatch[1] : slugify(biz.name);
    const shortId = slugify(rawSlug).slice(-48);

    const addr = biz.address || {};
    const city = addr.addressLocality || (Array.isArray(biz.areaServed) ? biz.areaServed[0] : '') || '';
    const state = addr.addressRegion || '';
    const pincode = addr.postalCode || undefined;
    const locId = registerLocation(city, state, addr.addressCountry || 'India', undefined, undefined, pincode);

    const crumbCategory = crumbs?.itemListElement?.[1]?.name || '';
    const imgs = [
      ...new Set(
        [...html.matchAll(/https:\/\/setmyevent\.com\/assets\/uploads\/vendors\/[^"'\s)]+/g)].map((m) => m[0])
      ),
    ].slice(0, 6);

    const emails = [
      ...new Set([...html.matchAll(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g)].map((m) => m[0])),
    ].filter((e) => !e.toLowerCase().includes('setmyevent') && e.toLowerCase() !== 'you@example.com');

    const phones = [
      ...new Set([...html.matchAll(/\+91[- ]?\d{10}|\b0?\d{10}\b/g)].map((m) => m[0])),
    ].filter((p) => !p.includes('6239748911'));

    const isVenue =
      /venue|banquet|marriage|resort|lawn|mandapam|palace|hotel/i.test(crumbCategory) &&
      !/planner|cater|photo|decor|dj|makeup|mehendi/i.test(crumbCategory);

    if (isVenue) {
      const venueId = `v_sme_${shortId}`;
      writer.set(
        db.collection('venues').doc(venueId),
        {
          venueId,
          name: biz.name,
          description: biz.description || `${biz.name} in ${city || 'India'}.`,
          venueTypeId: mapVenueType(`${crumbCategory} ${biz.name}`),
          locationId: locId,
          address: addr.streetAddress || [city, state].filter(Boolean).join(', '),
          ...(pincode ? { pincode } : {}),
          capacity: 300,
          amenities: [],
          images: imgs,
          ...(emails[0] ? { contactEmail: emails[0] } : {}),
          ...(phones[0] ? { contactPhone: phones[0] } : {}),
          sourceUrl: url,
          source: 'setmyevent',
          status: 'active',
          verified: true,
          createdAt: now,
        },
        { merge: true }
      );
      smeVenues++;
    } else {
      const vendorId = `vend_sme_${shortId}`;
      const catId = mapCategorySlug(crumbCategory || biz.description || '');
      writer.set(
        db.collection('vendors').doc(vendorId),
        {
          vendorId,
          userId: 'system_seed',
          businessName: biz.name,
          ownerName: biz.name,
          description: biz.description || `${biz.name} serving ${city || 'India'}.`,
          categoryIds: [catId],
          locationId: locId,
          address: addr.streetAddress || [city, state].filter(Boolean).join(', '),
          ...(pincode ? { pincode } : {}),
          ...(emails[0] ? { email: emails[0] } : {}),
          ...(phones[0] ? { phone: phones[0] } : {}),
          portfolioImages: imgs,
          pricingModel: 'quote',
          sourceUrl: url,
          source: 'setmyevent',
          verified: true,
          status: 'active',
          createdAt: now,
        },
        { merge: true }
      );
      smeVendors++;
    }

    if (smeProcessed % 500 === 0) {
      console.log(`SetMyEvent progress: ${smeProcessed}/${smeUrls.length} (venues=${smeVenues}, vendors=${smeVendors})`);
    }
  });
  console.log(`✅ SetMyEvent done: ${smeVenues} venues, ${smeVendors} vendors.`);

  // ── 2. INGEST SPALBA PROPERTIES (5,834 venues) ────────────────────────────
  console.log('Fetching Spalba property sitemap...');
  const spPropXml = await fetchText('https://spalba.com/sitemap/property_sitemap.xml');
  const spPropUrls = spPropXml ? [...spPropXml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]) : [];
  console.log(`Found ${spPropUrls.length} Spalba property URLs.`);

  let spVenues = 0;
  let spProcessed = 0;

  await runPool(spPropUrls, CONCURRENCY, async (url) => {
    const html = await fetchText(url);
    spProcessed++;
    if (!html) return;

    const ldBlocks = extractLdJsonBlocks(html);
    let place: any = null;
    for (const block of ldBlocks) {
      const graph = Array.isArray(block['@graph']) ? block['@graph'] : [block];
      const found = graph.find((x: any) =>
        ['Hotel', 'EventVenue', 'Place', 'LodgingBusiness', 'Resort', 'LocalBusiness'].includes(x['@type'])
      );
      if (found) {
        place = found;
        break;
      }
    }
    if (!place || !place.name) return;

    const slugMatch = url.match(/\/properties\/([^/?#]+)/);
    const rawSlug = slugMatch ? slugMatch[1] : slugify(place.name);
    const venueId = `v_spalba_${slugify(rawSlug).slice(0, 52)}`;

    const addr = place.address || {};
    const city = addr.addressLocality || '';
    const state = addr.addressRegion || '';
    const pincode = addr.postalCode || undefined;
    const lat = place.geo?.latitude ? Number(place.geo.latitude) : undefined;
    const lng = place.geo?.longitude ? Number(place.geo.longitude) : undefined;
    const locId = registerLocation(city, state, addr.addressCountry || 'India', lat, lng, pincode);

    const imgs = [
      ...new Set(
        [...html.matchAll(/https:\/\/cdn\.spalba\.com\/(?:common|Property)\/[^"'\s\\)]+/g)].map((m) => m[0])
      ),
    ].slice(0, 6);

    const amenities = Array.isArray(place.amenityFeature)
      ? place.amenityFeature.map((a: any) => a?.name).filter(Boolean).slice(0, 20)
      : [];

    const capacity = Number(place.maximumAttendeeCapacity) || 250;
    const rating = place.aggregateRating?.ratingValue ? Number(place.aggregateRating.ratingValue) : undefined;

    writer.set(
      db.collection('venues').doc(venueId),
      {
        venueId,
        name: place.name,
        description: (place.description || '').slice(0, 1200) || `${place.name} in ${city || 'India'}.`,
        venueTypeId: mapVenueType(`${place['@type']} ${place.name}`),
        locationId: locId,
        address: [addr.streetAddress, city, state, pincode].filter(Boolean).join(', '),
        ...(pincode ? { pincode } : {}),
        capacity,
        amenities,
        images: imgs,
        ...(rating ? { rating } : {}),
        ...(place.telephone ? { contactPhone: place.telephone } : {}),
        sourceUrl: url,
        source: 'spalba',
        status: 'active',
        verified: true,
        createdAt: now,
      },
      { merge: true }
    );
    spVenues++;

    if (spProcessed % 500 === 0) {
      console.log(`Spalba properties progress: ${spProcessed}/${spPropUrls.length} (venues=${spVenues})`);
    }
  });
  console.log(`✅ Spalba properties done: ${spVenues} venues.`);

  // ── 3. INGEST SPALBA VENDORS (215+ vendors) ───────────────────────────────
  console.log('Fetching Spalba vendor sitemap...');
  const spVendXml = await fetchText('https://spalba.com/sitemap/vendor_sitemap.xml');
  const spVendUrls = (spVendXml ? [...spVendXml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]) : []).filter((u) =>
    u.includes('/vendors/')
  );
  console.log(`Found ${spVendUrls.length} Spalba vendor URLs.`);

  let spVendors = 0;
  await runPool(spVendUrls, CONCURRENCY, async (url) => {
    const html = await fetchText(url);
    if (!html) return;

    const ldBlocks = extractLdJsonBlocks(html);
    let org: any = null;
    let page: any = null;
    for (const block of ldBlocks) {
      const graph = Array.isArray(block['@graph']) ? block['@graph'] : [block];
      if (!org) {
        org = graph.find((x: any) => ['LocalBusiness', 'Organization', 'ProfessionalService'].includes(x['@type']));
      }
      if (!page) {
        page = graph.find((x: any) => x['@type'] === 'ProfilePage');
      }
    }
    const name = org?.name || page?.headline;
    if (!name) return;

    const slugMatch = url.match(/\/vendors\/([^/?#]+)/);
    const rawSlug = slugMatch ? slugMatch[1] : slugify(name);
    const vendorId = `vend_spalba_${slugify(rawSlug).slice(0, 50)}`;

    const addr = org?.address || {};
    const city = addr.addressLocality || '';
    const state = addr.addressRegion || '';
    const locId = registerLocation(city, state, addr.addressCountry || 'India');

    const imgs = [
      ...new Set(
        [...html.matchAll(/https:\/\/cdn\.spalba\.com\/(?:common|Vendor|vendor)\/[^"'\s\\)]+/g)].map((m) => m[0])
      ),
    ].slice(0, 6);

    const desc = org?.description || page?.description || `${name} event vendor on Spalba.`;
    writer.set(
      db.collection('vendors').doc(vendorId),
      {
        vendorId,
        userId: 'system_seed',
        businessName: name,
        ownerName: name,
        description: desc.slice(0, 1000),
        categoryIds: [mapCategorySlug(desc)],
        locationId: locId,
        ...(imgs.length ? { portfolioImages: imgs } : {}),
        ...(org?.telephone ? { phone: org.telephone } : {}),
        ...(org?.email ? { email: org.email } : {}),
        pricingModel: 'quote',
        sourceUrl: url,
        source: 'spalba',
        verified: true,
        status: 'active',
        createdAt: now,
      },
      { merge: true }
    );
    spVendors++;
  });
  console.log(`✅ Spalba vendors done: ${spVendors} vendors.`);

  // ── 4. WRITE ALL DISCOVERED LOCATIONS ─────────────────────────────────────
  for (const [locId, loc] of seenLocations.entries()) {
    writer.set(
      db.collection('locations').doc(locId),
      {
        locationId: locId,
        country: loc.country,
        state: loc.state,
        city: loc.city,
        area: loc.city,
        pincode: loc.pincode || '',
        latitude: loc.lat || 0,
        longitude: loc.lng || 0,
        active: true,
        timezone: 'Asia/Kolkata',
        createdAt: now,
      },
      { merge: true }
    );
  }

  console.log(`Flushing BulkWriter (${seenLocations.size} locations, ${smeVenues + spVenues} venues, ${smeVendors + spVendors} vendors)...`);
  await writer.close();
  console.log('🎉 Full catalog ingestion complete!');
}

if (require.main === module) {
  ingestFullCatalog()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Ingestion failed:', err);
      process.exit(1);
    });
}
