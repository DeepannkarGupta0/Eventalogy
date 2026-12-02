export interface VenueItem {
  id: string;
  name: string;
  city: string;
  fullCity: string;
  spaceType: "Heritage Palace" | "Convention Hall" | "Resort" | "Outdoor Lawn";
  capacityPax: number;
  capacityLabel: string;
  tariff: string;
  verified: boolean;
  spacesCount: number;
  power: string;
  curfew: string;
  rating: string;
  image: string;
  tags: string[];
}

export interface VendorItem {
  id: string;
  name: string;
  city: string;
  category: string;
  categoryKey: "Audio" | "Lighting" | "Catering" | "Power" | "Decor" | "Photography";
  tier: string;
  rating: string;
  pricing: string;
  manifest: string;
  crewCount: string;
  image: string;
}

export interface PackageItem {
  id: string;
  name: string;
  tierLabel: string;
  theme: "ebony" | "ivory" | "jade";
  summary: string;
  priceLabel: string;
  benefits: string[];
}

export const PACKAGES_CATALOG: PackageItem[] = [
  {
    id: "plan-essential",
    name: "Essential",
    tierLabel: "Intimate Gatherings • 50–120 Guests",
    theme: "ebony",
    summary: "Ideal for birthdays, house parties, and intimate family functions with verified decor and sound.",
    priceLabel: "From ₹49,000",
    benefits: [
      "Verified banquet or lawn shortlisting in your city",
      "Custom floral backdrop & warm ambient lighting",
      "Clean PA sound system & cordless mics",
      "Dedicated coordinator & 25/50/25 milestone escrow",
    ],
  },
  {
    id: "plan-celebration",
    name: "Celebration",
    tierLabel: "Weddings, Sangeet & Fests • 150–350 Guests",
    theme: "ivory",
    summary: "Complete stage, decor, sound, and hospitality coordination built for Indian celebrations.",
    priceLabel: "From ₹1,49,000",
    benefits: [
      "Curated venue matching with power & curfew checks",
      "Stage, mandap or thematic decor architecture",
      "Line-array sound, truss lighting & silent DG backup",
      "On-site production lead & escrow protection",
    ],
  },
  {
    id: "plan-corporate",
    name: "Corporate",
    tierLabel: "Summits, Launches & Offsites • 100–400 Guests",
    theme: "jade",
    summary: "Structured AV, seating, and venue execution for conferences, college fests, and brand events.",
    priceLabel: "From ₹2,25,000",
    benefits: [
      "Conference hall or auditorium sourcing & hold",
      "LED backdrop screen, stage audio & wireless mics",
      "NBC 2016 egress & electrical load pre-screening",
      "Itemized GST-compliant billing & milestone escrow",
    ],
  },
];

export const VENUES_CATALOG: VenueItem[] = [
  {
    id: "v-raipur-imperial",
    name: "The Grand Imperial Lawn & Palace",
    city: "Raipur",
    fullCity: "Raipur, Chhattisgarh",
    spaceType: "Outdoor Lawn",
    capacityPax: 650,
    capacityLabel: "650 Guests",
    tariff: "₹3,50,000 / day",
    verified: true,
    spacesCount: 3,
    power: "125 kVA 3-Phase",
    curfew: "10:00 PM Municipal",
    rating: "4.92",
    image: "https://images.unsplash.com/photo-1519167758481-83f550bb49b3?q=80&w=800&auto=format&fit=crop",
    tags: ["Open Lawn", "Grand Ballroom", "AC Banquet"],
  },
  {
    id: "v-bilaspur-heritage",
    name: "Royal Heritage Fort & Convention",
    city: "Bilaspur",
    fullCity: "Bilaspur, Chhattisgarh",
    spaceType: "Heritage Palace",
    capacityPax: 1200,
    capacityLabel: "1,200 Guests",
    tariff: "₹5,20,000 / day",
    verified: true,
    spacesCount: 5,
    power: "200 kVA DG Backup",
    curfew: "10:00 PM Municipal",
    rating: "4.95",
    image: "https://images.unsplash.com/photo-1566073771259-6a8506099945?q=80&w=800&auto=format&fit=crop",
    tags: ["Heritage Fort", "Amphitheatre", "Helipad"],
  },
  {
    id: "v-bhilai-arena",
    name: "Mayfair Arena & Amphitheatre",
    city: "Bhilai",
    fullCity: "Bhilai, Chhattisgarh",
    spaceType: "Convention Hall",
    capacityPax: 2500,
    capacityLabel: "2,500 Guests",
    tariff: "₹7,50,000 / day",
    verified: true,
    spacesCount: 4,
    power: "250A Main Feed",
    curfew: "10:30 PM Permitted",
    rating: "4.90",
    image: "https://images.unsplash.com/photo-1511578314322-379afb476865?q=80&w=800&auto=format&fit=crop",
    tags: ["Stadium Ground", "Concert Truss", "Heavy Rigging"],
  },
  {
    id: "v-delhi-convention",
    name: "Imperial Convention Arena",
    city: "Delhi",
    fullCity: "Aerocity, New Delhi",
    spaceType: "Convention Hall",
    capacityPax: 3000,
    capacityLabel: "3,000 Guests",
    tariff: "₹12,00,000 / day",
    verified: true,
    spacesCount: 8,
    power: "500 kVA Dual DG",
    curfew: "24-Hour Indoor Sound",
    rating: "4.97",
    image: "https://images.unsplash.com/photo-1540575467063-178a50c2df87?q=80&w=800&auto=format&fit=crop",
    tags: ["Aero Hub", "Pillarless 20m Height", "Expo Floor"],
  },
  {
    id: "v-jaipur-palace",
    name: "Rambagh Royal Courtyard & Darbar",
    city: "Jaipur",
    fullCity: "Jaipur, Rajasthan",
    spaceType: "Heritage Palace",
    capacityPax: 900,
    capacityLabel: "900 Guests",
    tariff: "₹9,50,000 / day",
    verified: true,
    spacesCount: 6,
    power: "300 kVA Silent DG",
    curfew: "10:00 PM Outdoor / Late Indoor",
    rating: "4.98",
    image: "https://images.unsplash.com/photo-1519741497674-611481863552?q=80&w=800&auto=format&fit=crop",
    tags: ["Royal Courtyard", "Destination Wedding", "85 Suites"],
  },
  {
    id: "v-bengaluru-tech",
    name: "Conrad Bengaluru Grand Ballroom",
    city: "Bengaluru",
    fullCity: "Ulsoor, Bengaluru",
    spaceType: "Resort",
    capacityPax: 800,
    capacityLabel: "800 Guests",
    tariff: "₹6,80,000 / day",
    verified: true,
    spacesCount: 7,
    power: "400 kVA Integrated",
    curfew: "11:30 PM Indoor Ballroom",
    rating: "4.94",
    image: "https://images.unsplash.com/photo-1505373877841-8d25f7d46678?q=80&w=800&auto=format&fit=crop",
    tags: ["Corporate Summit", "LED Rigging", "Lake View"],
  },
];

export const VENDORS_CATALOG: VendorItem[] = [
  {
    id: "vnd-sound-pro",
    name: "Acoustic Dynamics Audio Labs",
    city: "Bengaluru",
    category: "Concert Audio & PA",
    categoryKey: "Audio",
    tier: "TIER 5 KYC VERIFIED",
    rating: "4.95",
    pricing: "Starting at ₹85,000 / day",
    manifest: "16x JBL VTX Line Array • Crown I-Tech 12000HD • Soundcraft Vi3000 • Shure Axient Digital",
    crewCount: "12 Certified Sound Engineers",
    image: "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?q=80&w=800&auto=format&fit=crop",
  },
  {
    id: "vnd-light-truss",
    name: "Lumina Intelligent Truss & Rigging",
    city: "Delhi NCR",
    category: "Lighting & Trussing",
    categoryKey: "Lighting",
    tier: "TIER 5 KYC VERIFIED",
    rating: "4.92",
    pricing: "Starting at ₹1,10,000 / day",
    manifest: "grandMA3 Full Size • 32x Robe MegaPointe • 24x Martin MAC Viper • Eurotruss FD34 Alloy",
    crewCount: "16 Rigging Technicians",
    image: "https://images.unsplash.com/photo-1501386761578-eac5c94b800a?q=80&w=800&auto=format&fit=crop",
  },
  {
    id: "vnd-royal-catering",
    name: "Mewar Royal Banquets & Hospitality",
    city: "Jaipur",
    category: "Royal Catering Fleet",
    categoryKey: "Catering",
    tier: "FSSAI & KYC VERIFIED",
    rating: "4.98",
    pricing: "From ₹2,200 / plate",
    manifest: "Mobile Cold-Chain Fleets • 120 Uniformed Staff • ISO 22000 Certified Kitchens",
    crewCount: "120 Service Staff",
    image: "https://images.unsplash.com/photo-1555244162-803834f70033?q=80&w=800&auto=format&fit=crop",
  },
  {
    id: "vnd-dg-power",
    name: "Silent-Gen Industrial Power & Cabling",
    city: "Raipur",
    category: "Temporary Power & DGs",
    categoryKey: "Power",
    tier: "TIER 4 KYC VERIFIED",
    rating: "4.89",
    pricing: "Starting at ₹45,000 / day",
    manifest: "2x 250 kVA Cummins Silent DG • Automatic Transfer Switch (ATS) • 500m 4-Core Copper",
    crewCount: "6 Licensed Electricians",
    image: "https://images.unsplash.com/photo-1581092160607-ee22621dd758?q=80&w=800&auto=format&fit=crop",
  },
  {
    id: "vnd-floral-arch",
    name: "Atelier Botanica Floral & Stage Decor",
    city: "Mumbai",
    category: "Floral & Stage Architecture",
    categoryKey: "Decor",
    tier: "TIER 5 KYC VERIFIED",
    rating: "4.96",
    pricing: "Starting at ₹2,40,000 / event",
    manifest: "Custom Mandap & Keynote Stage Carpentry • Imported Dutch Blooms • Acoustic Drapery",
    crewCount: "28 Production Artisans",
    image: "https://images.unsplash.com/photo-1519225421980-715cb0215aed?q=80&w=800&auto=format&fit=crop",
  },
  {
    id: "vnd-cinema-lens",
    name: "Chronicle Cinema & Live Broadcast",
    city: "Bengaluru",
    category: "Photography & Live Film",
    categoryKey: "Photography",
    tier: "TIER 5 KYC VERIFIED",
    rating: "4.93",
    pricing: "Starting at ₹1,25,000 / day",
    manifest: "RED Komodo 6K • Multi-Cam Keynotes • Same-Day Highlight Edit • Drone Aerials",
    crewCount: "8 Cinematographers",
    image: "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?q=80&w=800&auto=format&fit=crop",
  },
];
