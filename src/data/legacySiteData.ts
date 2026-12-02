export interface EventCategoryGroup {
  id: string;
  title: string;
  tagline: string;
  items: string[];
}

export interface TestimonialItem {
  quote: string;
  author: string;
  role: string;
  location: string;
}

export interface TeamMember {
  name: string;
  role: string;
  image: string;
}

export interface TimelineMilestone {
  date: string;
  title: string;
  description: string;
}

export interface GalleryPhoto {
  src: string;
  caption: string;
}

export const COMPANY_INFO = {
  brandName: "Eventalogy India",
  legalEntity: "Aavni Enterprises Pvt Ltd & Eventalogy India",
  since: "December 2024",
  address: "CCC Building, NIT Raipur, GE Road, Raipur, Chhattisgarh, India",
  bookingEmail: "info.desienterprises@gmail.com",
  businessEmail: "atanwar019.btech2022@cse.nitrr.ac.in",
  phone: "+91 771 400 9000",
  whatsappUrl:
    "https://wa.me/917714009000?text=Hi%20Eventalogy!%20I%20would%20like%20to%20plan%20an%20event.",
  linkedinUrl: "https://www.linkedin.com/company/eventology-in/jobs/",
};

export const MARQUEE_EVENTS = [
  "International Master League",
  "Legends90 League",
  "Rangilo Raas Season 1 & 2",
  "BIT Bhilai E-Cell Summit",
];

export const MEDIA_RECOGNITION = [
  "Nav Bharat",
  "Startup India",
  "Google Developer Program",
];

export const TEAM_MEMBERS: TeamMember[] = [
  { name: "Ankur Singh Jethuri", role: "CFO", image: "/images/legacy/about_5.jpg" },
  { name: "Ayush Tanwar", role: "Founder & CEO", image: "/images/legacy/about_6.jpg" },
  { name: "Abhijeet Pandey", role: "COO", image: "/images/legacy/about_7.jpg" },
  { name: "Anvik Kunala", role: "Co-Founder & CMO", image: "/images/legacy/about_8.jpg" },
];

export const TIMELINE_MILESTONES: TimelineMilestone[] = [
  {
    date: "December 2024",
    title: "Founded in Raipur",
    description:
      "Eventalogy India launched at NIT Raipur (Aavni Enterprises Pvt Ltd) by Ayush Tanwar & Anvik Kunala to bring verified, tech-first event execution to Chhattisgarh.",
  },
  {
    date: "2025",
    title: "Marquee Leagues & Cultural Festivals",
    description:
      "Executed production & operations across International Master League 2025, Legends90 League, Rangilo Raas Season 1 & 2, E-Summit, and BIT Bhilai E-Cell.",
  },
  {
    date: "2025 – 2026",
    title: "National Ecosystem Recognition",
    description:
      "Featured across Nav Bharat, Startup India, and the Google Developer Program while expanding verified venue and vendor networks across Raipur, Mumbai, Delhi NCR & Bengaluru.",
  },
  {
    date: "2026",
    title: "AI Studio & 25/50/25 Escrow Platform",
    description:
      "Rolled out the Eventalogy Digital Studio with 5,600+ venues, 3,200+ KYC-audited vendors, reverse vendor bidding, and milestone escrow protection.",
  },
];

export const EVENT_GALLERY: GalleryPhoto[] = [
  { src: "/images/legacy/event_12.jpg", caption: "International Master League 2025" },
  { src: "/images/legacy/event_7.jpg", caption: "E-Summit" },
  { src: "/images/legacy/event_25.jpg", caption: "Ozoro & Tomorrowland" },
  { src: "/images/legacy/event_3.jpg", caption: "Live Production & Stage" },
  { src: "/images/legacy/event_4.jpg", caption: "Festival & Crowd Execution" },
  { src: "/images/legacy/event_5.jpg", caption: "Rangilo Raas & Cultural Nights" },
  { src: "/images/legacy/event_6.jpg", caption: "Corporate & Youth Summit" },
  { src: "/images/legacy/event_8.jpg", caption: "Artist & Concert Setup" },
  { src: "/images/legacy/event_9.jpg", caption: "Stadium & Arena Operations" },
  { src: "/images/legacy/event_15.jpg", caption: "Wedding & Decor Showcase" },
  { src: "/images/legacy/event_17.jpg", caption: "Lighting & Truss Rigging" },
  { src: "/images/legacy/event_20.jpg", caption: "On-Ground Event Execution" },
];

export const PARTNER_LOGOS: string[] = [
  "/images/legacy/about_9.jpg",
  "/images/legacy/about_10.jpg",
  "/images/legacy/about_11.jpg",
  "/images/legacy/about_12.jpg",
  "/images/legacy/about_13.jpg",
  "/images/legacy/about_14.jpg",
  "/images/legacy/about_16.jpg",
  "/images/legacy/about_17.jpg",
  "/images/legacy/about_18.jpg",
  "/images/legacy/about_19.jpg",
];

export const EVENT_CATEGORY_GROUPS: EventCategoryGroup[] = [
  {
    id: "weddings",
    title: "Weddings & Traditions",
    tagline: "Destination, heritage & intimate ceremonies orchestrated end-to-end.",
    items: [
      "Destination Wedding",
      "Luxury Wedding",
      "Budget Wedding",
      "Theme Wedding",
      "Traditional Wedding",
      "Beach Wedding",
      "Hill Station Wedding",
      "Engagements, Sangeet & Mehndi",
      "Receptions",
    ],
  },
  {
    id: "corporate",
    title: "Corporate & Summits",
    tagline: "Built for scale — conferences, launches, and enterprise retreats.",
    items: [
      "Product & Store Launches",
      "Annual General Meeting",
      "Award Ceremony",
      "Corporate Retreat",
      "Dealer Meet",
      "Corporate Training & Team Building",
      "Business Conference",
      "Networking Event",
    ],
  },
  {
    id: "sports",
    title: "Sports & Leagues",
    tagline: "From stadium cricket leagues to local tournaments and esports.",
    items: [
      "Cricket Leagues & Tournaments",
      "Indoor Sports",
      "Outdoor Sports",
      "Esports Tournaments",
      "Local Ground Setup & Broadcast",
    ],
  },
  {
    id: "college",
    title: "College & Youth Fests",
    tagline: "High-energy campus festivals, artist nights & audience promotion.",
    items: [
      "Annual College Fests",
      "Fresher's & Farewell Nights",
      "Cultural Nights",
      "E-Cell & Tech Summits",
      "Campus Promotion & Marketing",
    ],
  },
  {
    id: "concerts",
    title: "Concerts & Cultural",
    tagline: "Live concerts, Navratri Garba, exhibitions, and city-wide festivals.",
    items: [
      "Live Concerts & DJ Nights",
      "Navratri & Dandiya",
      "Stand-up Comedy & Talent Shows",
      "Celebrity Meet & Greet",
      "Cultural, Trade & Property Expos",
      "Holi, Diwali, Christmas & New Year",
    ],
  },
  {
    id: "home",
    title: "Home, Birthdays & Ceremonial",
    tagline: "Personal milestones, pujas, and family gatherings with zero stress.",
    items: [
      "Kids, Adult & Milestone Birthdays",
      "Themed & Surprise Parties",
      "Housewarmings & Baby Showers",
      "Mundan, Naming & Annaprashan",
      "Puja, Havan & Satsang/Kirtan",
      "Memorial & Prayer Meets",
    ],
  },
];

export const CLIENT_TESTIMONIALS: TestimonialItem[] = [
  {
    quote:
      "Eventology & its team made my wedding pre-photoshoot easier and amazing. Everything was smooth in execution and planning.",
    author: "Ishu Thakur",
    role: "Wedding Service",
    location: "Raipur, CG",
  },
  {
    quote:
      "Our college organizes our flagship event every year, and for the first time we saw massive audience traction — all thanks to Eventology and their Promotion & Marketing Package.",
    author: "Ashish Shrivastav",
    role: "E-Cell, Bhilai Institute of Technology",
    location: "Bhilai, CG",
  },
  {
    quote:
      "I had a plan for my music concert and visited their office — the best choice I made. Best venue and vendor selection in the city. Recommended to all my friends!",
    author: "Govind Kumar Yadav",
    role: "Concert Service",
    location: "Raipur, CG",
  },
];
