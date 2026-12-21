import * as bcrypt from 'bcryptjs';
import { count } from 'drizzle-orm';
import type { AppDatabase } from './db.module';
import {
  companyProfiles,
  connections,
  conversations,
  enquiries,
  listings,
  messages,
  personalProfiles,
  users,
} from './schema';

export async function seedIfEmpty(db: AppDatabase): Promise<boolean> {
  const existing = await db.select({ value: count() }).from(users);
  if ((existing[0]?.value ?? 0) > 0) {
    return false;
  }

  const demoPasswordHash = await bcrypt.hash('Demo@1234', 10);

  const [aravind, meenakshi, karthik, priya, vikram, divya] = await db
    .insert(users)
    .values([
      {
        email: 'aravind@kovaitextiles.in',
        phone: '+919842211001',
        passwordHash: demoPasswordHash,
        roles: ['Manufacturer', 'Exporter', 'Business Owner'],
        primaryLocation: 'Coimbatore, Tamil Nadu',
        industry: 'Textiles & Apparel',
        businessStage: 'Established',
        interests: ['Export Markets', 'Bulk Buyers', 'Sustainable Yarn'],
        isEmailVerified: true,
        isPhoneVerified: true,
        onboardingCompleted: true,
      },
      {
        email: 'meenakshi@chennaiforge.in',
        phone: '+919840022002',
        passwordHash: demoPasswordHash,
        roles: ['Manufacturer', 'Supplier'],
        primaryLocation: 'Chennai, Tamil Nadu',
        industry: 'Industrial Machinery & Auto',
        businessStage: 'Scaling',
        interests: ['OEM Partnerships', 'EV Supply Chain', 'CNC Automation'],
        isEmailVerified: true,
        isPhoneVerified: true,
        onboardingCompleted: true,
      },
      {
        email: 'karthik@tiruppurapparel.in',
        phone: '+919843033003',
        passwordHash: demoPasswordHash,
        roles: ['Exporter', 'Wholesaler', 'Manufacturer'],
        primaryLocation: 'Tiruppur, Tamil Nadu',
        industry: 'Textiles & Apparel',
        businessStage: 'Established',
        interests: ['Private Label', 'European Buyers', 'Raw Fabric Sourcing'],
        isEmailVerified: true,
        isPhoneVerified: true,
        onboardingCompleted: true,
      },
      {
        email: 'priya@maduraifoods.in',
        phone: '+919842144004',
        passwordHash: demoPasswordHash,
        roles: ['Supplier', 'Wholesaler'],
        primaryLocation: 'Madurai, Tamil Nadu',
        industry: 'Food & Agro Processing',
        businessStage: 'Growing',
        interests: ['Retail Distribution', 'Packaging Partners', 'Export Compliance'],
        isEmailVerified: true,
        isPhoneVerified: false,
        onboardingCompleted: true,
      },
      {
        email: 'vikram@southventures.in',
        phone: '+919845055005',
        passwordHash: demoPasswordHash,
        roles: ['Investor', 'Business Mentor'],
        primaryLocation: 'Chennai, Tamil Nadu',
        industry: 'Finance & Venture Capital',
        businessStage: 'Established',
        interests: ['B2B Manufacturing', 'DeepTech', 'D2C Brands'],
        isEmailVerified: true,
        isPhoneVerified: true,
        onboardingCompleted: true,
      },
      {
        email: 'divya@erodepack.in',
        phone: '+919842766006',
        passwordHash: demoPasswordHash,
        roles: ['Service Provider', 'Manufacturer'],
        primaryLocation: 'Erode, Tamil Nadu',
        industry: 'Packaging & Printing',
        businessStage: 'Early Stage',
        interests: ['FMCG Clients', 'Export Packaging', 'D2C Startups'],
        isEmailVerified: true,
        isPhoneVerified: false,
        onboardingCompleted: true,
      },
    ])
    .returning();

  await db.insert(personalProfiles).values([
    {
      userId: aravind.id,
      fullName: 'Aravindhan Sundaram',
      headline: 'Managing Director at Kovai Loom & Spinning Mills',
      skills: ['Spinning Operations', 'Export Logistics', 'Organic Cotton Sourcing'],
      experienceYears: 14,
      about:
        'Second-generation textile manufacturer in Coimbatore supplying combed yarn and knitted fabrics across India and EU markets.',
      networkingPreferences: ['Bulk Buyers', 'Apparel Exporters', 'Packaging Suppliers'],
      contactPreference: 'everyone',
    },
    {
      userId: meenakshi.id,
      fullName: 'Meenakshi Ramanathan',
      headline: 'Founder & CEO at Chennai Precision Forgings',
      skills: ['CNC Machining', 'ISO 9001 Quality', 'EV Component Tooling'],
      experienceYears: 11,
      about:
        'Building precision automotive and EV drivetrain components in Ambattur Industrial Estate, Chennai.',
      networkingPreferences: ['Tier-1 OEMs', 'Raw Steel Suppliers', 'Industrial Investors'],
      contactPreference: 'everyone',
    },
    {
      userId: karthik.id,
      fullName: 'Karthik Subramanian',
      headline: 'Director of Exports at Tiruppur Knitwear Exports',
      skills: ['Apparel Merchandising', 'FOB Shipping', 'Sustainable Dyeing'],
      experienceYears: 9,
      about:
        'Partnering with global fashion brands and domestic wholesalers for high-volume knitwear manufacturing.',
      networkingPreferences: ['Yarn Mills', 'Freight Forwarders', 'International Buyers'],
      contactPreference: 'everyone',
    },
    {
      userId: priya.id,
      fullName: 'Priya Natarajan',
      headline: 'Founder at Madurai Spice & Cold-Press Oils',
      skills: ['Food Processing', 'FSSAI Compliance', 'Direct Farm Sourcing'],
      experienceYears: 6,
      about:
        'Producing cold-pressed sesame oil and GI-tagged Madurai spices for B2B hospitality and wholesale channels.',
      networkingPreferences: ['Distributors', 'Packaging Partners', 'Export Advisors'],
      contactPreference: 'everyone',
    },
    {
      userId: vikram.id,
      fullName: 'Vikramaditya Rao',
      headline: 'Managing Partner at Cauvery Growth Partners',
      skills: ['Seed Investing', 'Unit Economics', 'Industrial Scale-up'],
      experienceYears: 16,
      about:
        'Backing ambitious founders across Tamil Nadu and South India building manufacturing, B2B SaaS, and supply-chain ventures.',
      networkingPreferences: ['Startup Founders', 'Manufacturing Leaders', 'Co-Investors'],
      contactPreference: 'connections_or_enquiry',
    },
    {
      userId: divya.id,
      fullName: 'Divya Krishnan',
      headline: 'Co-Founder at Erode EcoPack Solutions',
      skills: ['Corrugated Design', 'Brand Printing', 'Sustainable Packaging'],
      experienceYears: 5,
      about:
        'Helping D2C brands and exporters switch to durable, recyclable corrugated cartons and kraft mailers.',
      networkingPreferences: ['Food Processors', 'Apparel Exporters', 'Startup Founders'],
      contactPreference: 'everyone',
    },
  ]);

  const [kovaiCo, chennaiCo, tiruppurCo, maduraiCo, cauveryCo, erodeCo] = await db
    .insert(companyProfiles)
    .values([
      {
        ownerId: aravind.id,
        companyName: 'Kovai Loom & Spinning Mills Pvt Ltd',
        description:
          'GOTS-certified spinning mill producing 30s/40s combed cotton yarn and interlock knitted fabrics with 45,000 spindles.',
        industry: 'Textiles & Apparel',
        category: 'Yarn & Fabric Manufacturing',
        location: 'Coimbatore, Tamil Nadu',
        website: 'https://kovaitextiles.in',
        gstin: '33AAACK1234F1Z5',
        companySize: '100-250 employees',
        experienceYears: 22,
        manufacturingCapabilities: '45,000 spindles; 18 tonnes/day combed & compact yarn capacity',
        exportImportCapabilities: 'Direct export to Bangladesh, Sri Lanka, Germany, and UAE',
        verificationStatus: 'verified',
      },
      {
        ownerId: meenakshi.id,
        companyName: 'Chennai Precision Forgings',
        description:
          'High-precision 5-axis CNC machining and hot forging facility serving EV, automotive, and hydraulic OEMs.',
        industry: 'Industrial Machinery & Auto',
        category: 'CNC & Forged Components',
        location: 'Chennai, Tamil Nadu',
        website: 'https://chennaiforge.in',
        gstin: '33AABCC5678K1Z2',
        companySize: '50-100 employees',
        experienceYears: 11,
        manufacturingCapabilities: '28 CNC turning/milling centers; 1,200T forging press',
        exportImportCapabilities: 'Export-ready IATF 16949 packaging for EU & ASEAN OEMs',
        verificationStatus: 'verified',
      },
      {
        ownerId: karthik.id,
        companyName: 'Tiruppur Knitwear Exports',
        description:
          'Full-service garment manufacturer offering cutting, stitching, printing, and private-label export for tees, polos, and hoodies.',
        industry: 'Textiles & Apparel',
        category: 'Apparel Manufacturing',
        location: 'Tiruppur, Tamil Nadu',
        website: 'https://tiruppurapparel.in',
        gstin: '33AAACT9012M1Z9',
        companySize: '250+ employees',
        experienceYears: 15,
        manufacturingCapabilities: '120,000 garments/month; OEKO-TEX compliant dyeing partner',
        exportImportCapabilities: 'FOB Chennai/Tuticorin port shipments to UK, US, and GCC',
        verificationStatus: 'verified',
      },
      {
        ownerId: priya.id,
        companyName: 'Madurai Spice & Cold-Press Oils',
        description:
          'Traditional wood-pressed (Marachekku) edible oils and single-origin South Indian spices in bulk B2B packs.',
        industry: 'Food & Agro Processing',
        category: 'Edible Oils & Spices',
        location: 'Madurai, Tamil Nadu',
        website: 'https://maduraifoods.in',
        gstin: '33AAACM3456P1Z1',
        companySize: '15-50 employees',
        experienceYears: 6,
        manufacturingCapabilities: '12,000 litres/month cold-pressed oil; automated spice grinding',
        exportImportCapabilities: 'APEDA registered; seeking international food distributors',
        verificationStatus: 'pending',
      },
      {
        ownerId: vikram.id,
        companyName: 'Cauvery Growth Partners',
        description:
          'Early-stage venture fund and strategic advisory backing industrial tech, B2B commerce, and export-oriented startups.',
        industry: 'Finance & Venture Capital',
        category: 'Venture Capital & Advisory',
        location: 'Chennai, Tamil Nadu',
        website: 'https://southventures.in',
        companySize: '10-20 employees',
        experienceYears: 12,
        verificationStatus: 'verified',
      },
      {
        ownerId: divya.id,
        companyName: 'Erode EcoPack Solutions',
        description:
          'Custom 3-ply/5-ply corrugated shipping boxes, die-cut mailers, and food-grade paper packaging.',
        industry: 'Packaging & Printing',
        category: 'Corrugated Cartons & Mailers',
        location: 'Erode, Tamil Nadu',
        website: 'https://erodepack.in',
        companySize: '15-50 employees',
        experienceYears: 5,
        manufacturingCapabilities: '80,000 boxes/day with flexo 4-color custom branding',
        verificationStatus: 'unverified',
      },
    ])
    .returning();

  const [yarnListing, cncListing] = await db
    .insert(listings)
    .values([
      {
        companyId: kovaiCo.id,
        ownerId: aravind.id,
        title: '40s Combed Organic Cotton Yarn (GOTS Certified)',
        description:
          'High-tenacity 40s Ne combed ring-spun organic cotton yarn suitable for fine single jersey and interlock knitting.',
        category: 'Textiles & Apparel',
        listingType: 'product',
        priceMin: 285,
        priceMax: 315,
        currency: 'INR',
        unit: 'kg',
        moq: '500 kg',
        availableQuantity: '25,000 kg',
        supplyCapacity: '18 tonnes / day',
        location: 'Coimbatore, Tamil Nadu',
        deliveryAvailable: true,
        exportAvailable: true,
        specifications: {
          Count: '40s Ne Combed',
          Certification: 'GOTS & OEKO-TEX Standard 100',
          Packing: '60 kg PP bags / export pallets',
        },
      },
      {
        companyId: chennaiCo.id,
        ownerId: meenakshi.id,
        title: 'Precision CNC Machined EV Motor Shafts & Housings',
        description:
          'Custom tolerance (+/- 0.01 mm) stainless steel and aluminium 6061-T6 machined shafts and housings for EV powertrains.',
        category: 'Industrial Machinery & Auto',
        listingType: 'product',
        priceMin: 420,
        priceMax: 1850,
        currency: 'INR',
        unit: 'piece',
        moq: '100 pieces',
        availableQuantity: '5,000 pieces / month',
        supplyCapacity: '15,000 units / quarter',
        location: 'Chennai, Tamil Nadu',
        deliveryAvailable: true,
        exportAvailable: true,
        specifications: {
          Tolerance: '+/- 0.01 mm',
          Material: 'SS 316 / EN24 / Al 6061-T6',
          Standard: 'IATF 16949 Quality Control',
        },
      },
      {
        companyId: tiruppurCo.id,
        ownerId: karthik.id,
        title: 'Private Label 220 GSM Oversized Cotton T-Shirts',
        description:
          '100% bio-washed combed cotton 220 GSM blank and custom-printed t-shirts for D2C apparel brands and wholesale exporters.',
        category: 'Textiles & Apparel',
        listingType: 'product',
        priceMin: 165,
        priceMax: 245,
        currency: 'INR',
        unit: 'piece',
        moq: '300 pieces',
        availableQuantity: '40,000 pieces',
        supplyCapacity: '120,000 pieces / month',
        location: 'Tiruppur, Tamil Nadu',
        deliveryAvailable: true,
        exportAvailable: true,
        specifications: {
          Fabric: '100% Bio-washed Cotton 220 GSM',
          Customization: 'Screen Print, DTF, Woven Neck Label',
          LeadTime: '18-21 Days',
        },
      },
      {
        companyId: maduraiCo.id,
        ownerId: priya.id,
        title: 'Wood-Pressed Gingelly (Sesame) Oil — Bulk B2B Cans',
        description:
          'Unrefined cold-pressed gingelly oil extracted in traditional vaagai wood chekku. Available in 15L tins and 200L drums.',
        category: 'Food & Agro Processing',
        listingType: 'product',
        priceMin: 310,
        priceMax: 345,
        currency: 'INR',
        unit: 'litre',
        moq: '150 litres',
        availableQuantity: '6,000 litres',
        supplyCapacity: '12,000 litres / month',
        location: 'Madurai, Tamil Nadu',
        deliveryAvailable: true,
        exportAvailable: false,
        specifications: {
          Extraction: 'Cold-Pressed Vaagai Wood Chekku',
          Packaging: '15L Food-Grade Tin / 200L Drum',
          ShelfLife: '9 Months',
        },
      },
      {
        companyId: erodeCo.id,
        ownerId: divya.id,
        title: 'Custom Printed 5-Ply Export Corrugated Master Cartons',
        description:
          'Heavy-duty kraft corrugated cartons engineered for apparel, machinery spares, and food export shipments.',
        category: 'Packaging & Printing',
        listingType: 'service',
        priceMin: 38,
        priceMax: 95,
        currency: 'INR',
        unit: 'box',
        moq: '1,000 boxes',
        availableQuantity: '100,000 boxes',
        supplyCapacity: '80,000 boxes / day',
        location: 'Erode, Tamil Nadu',
        deliveryAvailable: true,
        exportAvailable: false,
        specifications: {
          Ply: '5-Ply Virgin Kraft (180 GSM)',
          Printing: 'Up to 4-color Flexo Branding',
          Turnaround: '7 Working Days',
        },
      },
      {
        companyId: cauveryCo.id,
        ownerId: vikram.id,
        title: 'Manufacturing & B2B Startup Scale-Up Advisory Session',
        description:
          'Structured 1-on-1 financial modelling, working-capital planning, and Series A readiness review for growth-stage founders.',
        category: 'Finance & Venture Capital',
        listingType: 'service',
        priceMin: 0,
        priceMax: 0,
        currency: 'INR',
        unit: 'session',
        moq: '1 session',
        availableQuantity: '4 slots / month',
        supplyCapacity: 'Monthly founder office hours',
        location: 'Chennai, Tamil Nadu',
        deliveryAvailable: true,
        exportAvailable: false,
        specifications: {
          Stage: 'Revenue-stage / Seed / Pre-Series A',
          Focus: 'Unit Economics & Export Expansion',
        },
      },
    ])
    .returning();

  await db.insert(connections).values([
    {
      requesterId: aravind.id,
      recipientId: karthik.id,
      status: 'accepted',
      note: 'Long-term yarn supply partnership between Coimbatore & Tiruppur.',
    },
    {
      requesterId: meenakshi.id,
      recipientId: vikram.id,
      status: 'accepted',
      note: 'Connected regarding EV manufacturing expansion.',
    },
    {
      requesterId: priya.id,
      recipientId: aravind.id,
      status: 'pending',
      note: 'Hi Aravindhan, looking for guidance on Tamil Nadu export compliance.',
    },
  ]);

  const [sampleEnquiry] = await db
    .insert(enquiries)
    .values([
      {
        listingId: yarnListing.id,
        companyId: kovaiCo.id,
        buyerId: karthik.id,
        sellerId: aravind.id,
        subject: 'Monthly order enquiry for 40s Combed Organic Cotton Yarn',
        message:
          'Hi Aravindhan, we need 4 tonnes/month of 40s Ne GOTS yarn delivered to our Tiruppur knitting unit starting next month. Please share ex-mill pricing.',
        requiredQuantity: '4,000 kg / month',
        deliveryLocation: 'Tiruppur, Tamil Nadu',
        status: 'responded',
        sellerReply:
          'Thanks Karthik! We can lock INR 295/kg ex-Coimbatore for 4T monthly commitment. Sharing sample cone details in chat.',
      },
      {
        listingId: cncListing.id,
        companyId: chennaiCo.id,
        buyerId: aravind.id,
        sellerId: meenakshi.id,
        subject: 'Custom CNC textile loom spare rollers enquiry',
        message:
          'Looking for precision stainless steel guide rollers (500 pcs) as per CAD drawing.',
        requiredQuantity: '500 pieces',
        deliveryLocation: 'Coimbatore, Tamil Nadu',
        status: 'pending',
      },
    ])
    .returning();

  const [conv] = await db
    .insert(conversations)
    .values([
      {
        participantOneId: aravind.id,
        participantTwoId: karthik.id,
        enquiryId: sampleEnquiry.id,
        lastMessageText: 'Great, please dispatch 2 sample cones to Tiruppur Unit 2.',
        lastMessageAt: new Date(),
      },
    ])
    .returning();

  await db.insert(messages).values([
    {
      conversationId: conv.id,
      senderId: karthik.id,
      body: 'Hi Aravindhan, received your quote for 40s Ne organic yarn.',
      isRead: true,
    },
    {
      conversationId: conv.id,
      senderId: aravind.id,
      body: 'Awesome Karthik. Shall we send 2 sample cones for lab testing tomorrow?',
      isRead: true,
    },
    {
      conversationId: conv.id,
      senderId: karthik.id,
      body: 'Great, please dispatch 2 sample cones to Tiruppur Unit 2.',
      isRead: false,
    },
  ]);

  return true;
}
