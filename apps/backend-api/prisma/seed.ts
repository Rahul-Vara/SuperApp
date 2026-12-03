import {
  CategoryDomainKind,
  DiscountType,
  DocumentType,
  DocumentVerificationStatus,
  IntegrationType,
  PrismaClient,
  RegulatoryBody,
  SearchAuthorizationMode,
  SearchEntityType,
  ServiceStatus,
  UserRole,
  VendorStatus,
} from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import {
  INITIAL_SEARCH_CATALOG,
  INITIAL_SERVICE_REGISTRY,
  INITIAL_TRENDING_SEARCHES,
  ROOT_CATEGORIES,
  SUPPORTED_LOCATIONS,
  SUBCATEGORIES,
} from '@superapp/config';
import { provisionSuperAdmin } from './provision-admin';
import { MEMBERSHIP_TIER_DEFINITIONS } from '../src/modules/membership/membership.plans';

const prisma = new PrismaClient();

const PERMISSIONS_CATALOG = [
  { key: 'profile:read', module: 'users', description: 'Read own profile and addresses' },
  { key: 'cart:manage', module: 'orders', description: 'Manage personal shopping cart' },
  { key: 'orders:create', module: 'orders', description: 'Create orders and bookings' },
  { key: 'orders:manage', module: 'orders', description: 'Manage vendor orders and fulfillment' },
  { key: 'products:manage', module: 'products', description: 'Create and update vendor products' },
  { key: 'services:manage', module: 'services', description: 'Create and toggle vendor services' },
  { key: 'vendors:approve', module: 'vendors', description: 'Approve or suspend vendors' },
  { key: 'categories:manage', module: 'categories', description: 'Manage service categories' },
  { key: 'users:read', module: 'users', description: 'List and inspect user accounts' },
  { key: 'payments:inspect', module: 'payments', description: 'View payment intents & ledger' },
  { key: 'notifications:send', module: 'notifications', description: 'Dispatch platform alerts' },
  { key: 'admin:settings', module: 'admin', description: 'Manage global RBAC & platform config' },
  { key: 'documents:manage', module: 'uploads', description: 'Upload and view own verification documents' },
  { key: 'documents:verify', module: 'uploads', description: 'Verify or reject compliance documents' },
  { key: 'locations:manage', module: 'locations', description: 'Create and update serviceable location zones' },
  { key: 'audit:read', module: 'audit', description: 'View platform security audit trail' },
  { key: 'provider:manage', module: 'providers', description: 'Manage service provider offerings and zones' },
  { key: 'delivery:manage', module: 'delivery', description: 'Manage assigned food and parcel deliveries' },
  { key: 'jobs:manage', module: 'jobs', description: 'Manage job postings and applicant pipelines' },
  { key: 'clinical:manage', module: 'healthcare', description: 'Manage clinical schedules and appointments' },
  { key: 'finance:manage', module: 'finance', description: 'Manage authorized financial service listings' },
];

const ROLE_DEFINITIONS: Array<{
  code: UserRole;
  name: string;
  description: string;
  permissionKeys: string[];
}> = [
  {
    code: UserRole.CUSTOMER,
    name: 'Customer',
    description: 'Standard consumer with shopping, booking, and personal profile access',
    permissionKeys: ['profile:read', 'cart:manage', 'orders:create', 'documents:manage'],
  },
  {
    code: UserRole.VENDOR,
    name: 'Verified Vendor',
    description: 'Merchant managing catalog products, store services, and orders',
    permissionKeys: [
      'profile:read',
      'orders:manage',
      'products:manage',
      'services:manage',
      'documents:manage',
    ],
  },
  {
    code: UserRole.SERVICE_PROVIDER,
    name: 'Service Provider',
    description: 'Individual or field professional fulfilling on-demand home and local services',
    permissionKeys: ['profile:read', 'services:manage', 'provider:manage', 'documents:manage'],
  },
  {
    code: UserRole.DELIVERY_PARTNER,
    name: 'Delivery Partner',
    description: 'Fleet or courier partner fulfilling food, grocery, and logistics dispatches',
    permissionKeys: ['profile:read', 'delivery:manage', 'documents:manage'],
  },
  {
    code: UserRole.RECRUITER,
    name: 'Recruiter',
    description: 'Verified employer or hiring specialist managing jobs and applications',
    permissionKeys: ['profile:read', 'jobs:manage', 'documents:manage'],
  },
  {
    code: UserRole.DOCTOR,
    name: 'Licensed Doctor',
    description: 'Verified healthcare practitioner managing clinic and teleconsult schedules',
    permissionKeys: ['profile:read', 'clinical:manage', 'services:manage', 'documents:manage'],
  },
  {
    code: UserRole.FINANCIAL_SERVICE_PROVIDER,
    name: 'Financial Service Provider',
    description: 'Authorized BFSI advisor or institutional partner liaison',
    permissionKeys: ['profile:read', 'finance:manage', 'documents:manage'],
  },
  {
    code: UserRole.ADMIN,
    name: 'Platform Admin',
    description: 'Operations administrator overseeing vendors, categories, documents, and users',
    permissionKeys: [
      'profile:read',
      'users:read',
      'vendors:approve',
      'categories:manage',
      'orders:manage',
      'payments:inspect',
      'notifications:send',
      'documents:manage',
      'documents:verify',
      'locations:manage',
      'audit:read',
    ],
  },
  {
    code: UserRole.SUPER_ADMIN,
    name: 'Super Admin',
    description: 'Unrestricted platform governance across RBAC, billing, security, and registry',
    permissionKeys: PERMISSIONS_CATALOG.map((p) => p.key),
  },
];

async function main() {
  console.log('Seeding SuperApp normalized PostgreSQL database...');

  try {
    await prisma.$executeRawUnsafe('CREATE EXTENSION IF NOT EXISTS "pg_trgm"');
  } catch (err) {
    console.warn(
      'Notice: pg_trgm extension auto-creation skipped in seed:',
      err instanceof Error ? err.message : err,
    );
  }

  // 1. Permissions & Role Definitions
  const roleIdByCode = new Map<UserRole, string>();

  for (const perm of PERMISSIONS_CATALOG) {
    await prisma.permission.upsert({
      where: { key: perm.key },
      update: { module: perm.module, description: perm.description },
      create: perm,
    });
  }

  for (const roleDef of ROLE_DEFINITIONS) {
    const role = await prisma.roleDefinition.upsert({
      where: { code: roleDef.code },
      update: { name: roleDef.name, description: roleDef.description },
      create: { code: roleDef.code, name: roleDef.name, description: roleDef.description },
    });
    roleIdByCode.set(roleDef.code, role.id);

    await prisma.rolePermission.deleteMany({
      where: {
        roleId: role.id,
        permission: { key: { notIn: roleDef.permissionKeys } },
      },
    });

    for (const permKey of roleDef.permissionKeys) {
      const perm = await prisma.permission.findUnique({ where: { key: permKey } });
      if (!perm) continue;
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: perm.id } },
        update: {},
        create: { roleId: role.id, permissionId: perm.id },
      });
    }
  }

  const ensureUserRole = async (userId: string, roleCode: UserRole, isPrimary: boolean) => {
    const roleId = roleIdByCode.get(roleCode);
    if (!roleId) return;
    await prisma.userRoleAssignment.upsert({
      where: { userId_roleId: { userId, roleId } },
      update: isPrimary ? { isPrimary: true } : {},
      create: { userId, roleId, isPrimary },
    });
  };

  // 2. Hierarchical Categories, Search Index & Service Registry
  const categoryIdBySlug = new Map<string, string>();

  for (const cat of ROOT_CATEGORIES) {
    const saved = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {
        name: cat.name,
        description: cat.description,
        iconName: cat.iconName,
        accentColor: cat.accentColor,
        isActive: cat.isActive,
        isVisible: cat.isVisible ?? true,
        isFeatured: cat.isFeatured ?? false,
        displayOrder: cat.displayOrder,
        commissionRate: cat.commissionRate,
        parentId: null,
        depth: 0,
        domainKind: (cat.domainKind ?? 'COMMERCE') as CategoryDomainKind,
        regulatoryBody: (cat.regulatoryBody ?? 'NONE') as RegulatoryBody,
        keywords: cat.keywords ?? [],
      },
      create: {
        id: cat.id,
        slug: cat.slug,
        name: cat.name,
        description: cat.description,
        iconName: cat.iconName,
        accentColor: cat.accentColor,
        isActive: cat.isActive,
        isVisible: cat.isVisible ?? true,
        isFeatured: cat.isFeatured ?? false,
        displayOrder: cat.displayOrder,
        commissionRate: cat.commissionRate,
        parentId: null,
        depth: 0,
        domainKind: (cat.domainKind ?? 'COMMERCE') as CategoryDomainKind,
        regulatoryBody: (cat.regulatoryBody ?? 'NONE') as RegulatoryBody,
        keywords: cat.keywords ?? [],
      },
    });
    categoryIdBySlug.set(cat.slug, saved.id);
  }

  for (const sub of SUBCATEGORIES) {
    const resolvedParentId = sub.parentSlug
      ? (categoryIdBySlug.get(sub.parentSlug) ?? sub.parentId ?? null)
      : null;
    await prisma.category.upsert({
      where: { slug: sub.slug },
      update: {
        name: sub.name,
        description: sub.description,
        iconName: sub.iconName,
        accentColor: sub.accentColor,
        isActive: sub.isActive,
        isVisible: sub.isVisible ?? true,
        displayOrder: sub.displayOrder,
        commissionRate: sub.commissionRate,
        parentId: resolvedParentId,
        depth: 1,
        domainKind: (sub.domainKind ?? 'COMMERCE') as CategoryDomainKind,
        regulatoryBody: (sub.regulatoryBody ?? 'NONE') as RegulatoryBody,
        keywords: sub.keywords ?? [],
      },
      create: {
        id: sub.id,
        slug: sub.slug,
        name: sub.name,
        description: sub.description,
        iconName: sub.iconName,
        accentColor: sub.accentColor,
        isActive: sub.isActive,
        isVisible: sub.isVisible ?? true,
        displayOrder: sub.displayOrder,
        commissionRate: sub.commissionRate,
        parentId: resolvedParentId,
        depth: 1,
        domainKind: (sub.domainKind ?? 'COMMERCE') as CategoryDomainKind,
        regulatoryBody: (sub.regulatoryBody ?? 'NONE') as RegulatoryBody,
        keywords: sub.keywords ?? [],
      },
    });
  }

  for (const doc of INITIAL_SEARCH_CATALOG) {
    const location = SUPPORTED_LOCATIONS.find((item) => item.city === doc.city);
    await prisma.searchIndexEntry.upsert({
      where: { id: doc.id },
      update: {
        title: doc.title,
        subtitle: doc.subtitle,
        description: doc.description,
        entityType: doc.entityType as SearchEntityType,
        categorySlug: doc.categorySlug,
        subcategorySlug: doc.subcategorySlug ?? null,
        badge: doc.badge,
        city: doc.city,
        latitude: location?.latitude ?? null,
        longitude: location?.longitude ?? null,
        isLocationRelevant: doc.isLocationRelevant,
        priceValue: doc.priceValue ?? null,
        priceLabel: doc.priceLabel ?? null,
        rating: doc.rating ?? null,
        popularityScore: doc.popularityScore,
        authorizationMode: doc.authorizationMode as SearchAuthorizationMode,
        complianceNote: doc.complianceNote ?? null,
        partnerName: doc.partnerName ?? null,
        actionLabel: doc.actionLabel,
        targetRoute: doc.targetRoute,
        externalUrl: doc.externalUrl ?? null,
        tags: doc.tags,
        isActive: true,
        isDemoData: Boolean(doc.isDemoData),
      },
      create: {
        id: doc.id,
        title: doc.title,
        subtitle: doc.subtitle,
        description: doc.description,
        entityType: doc.entityType as SearchEntityType,
        categorySlug: doc.categorySlug,
        subcategorySlug: doc.subcategorySlug ?? null,
        badge: doc.badge,
        city: doc.city,
        latitude: location?.latitude ?? null,
        longitude: location?.longitude ?? null,
        isLocationRelevant: doc.isLocationRelevant,
        priceValue: doc.priceValue ?? null,
        priceLabel: doc.priceLabel ?? null,
        rating: doc.rating ?? null,
        popularityScore: doc.popularityScore,
        authorizationMode: doc.authorizationMode as SearchAuthorizationMode,
        complianceNote: doc.complianceNote ?? null,
        partnerName: doc.partnerName ?? null,
        actionLabel: doc.actionLabel,
        targetRoute: doc.targetRoute,
        externalUrl: doc.externalUrl ?? null,
        tags: doc.tags,
        isActive: true,
        isDemoData: Boolean(doc.isDemoData),
      },
    });
  }

  for (const trend of INITIAL_TRENDING_SEARCHES) {
    await prisma.searchTrendingQuery.upsert({
      where: { query: trend.query },
      update: {
        label: trend.label,
        categorySlug: trend.categorySlug,
        entityType: trend.entityType ? (trend.entityType as SearchEntityType) : null,
        score: trend.score,
        isActive: true,
      },
      create: {
        query: trend.query,
        label: trend.label,
        categorySlug: trend.categorySlug,
        entityType: trend.entityType ? (trend.entityType as SearchEntityType) : null,
        score: trend.score,
        isActive: true,
      },
    });
  }

  for (const srv of INITIAL_SERVICE_REGISTRY) {
    const category = await prisma.category.findUnique({ where: { slug: srv.categorySlug } });
    if (!category) continue;

    await prisma.serviceModule.upsert({
      where: { key: srv.key },
      update: {
        name: srv.name,
        description: srv.description,
        integrationType: srv.integrationType as IntegrationType,
        status: srv.status as ServiceStatus,
        routePath: srv.routePath,
        apiPrefix: srv.apiPrefix,
        version: srv.version,
        capabilities: srv.capabilities,
      },
      create: {
        key: srv.key,
        name: srv.name,
        description: srv.description,
        categoryId: category.id,
        integrationType: srv.integrationType as IntegrationType,
        status: srv.status as ServiceStatus,
        routePath: srv.routePath,
        apiPrefix: srv.apiPrefix,
        version: srv.version,
        capabilities: srv.capabilities,
      },
    });
  }

  // 3. Provision Platform Administrator & Guarded Non-Prod Demo Catalog
  const isProduction = process.env.NODE_ENV === 'production';
  const allowDemoSeed = !isProduction && process.env.SEED_DEMO_DATA !== 'false';

  const bootstrapEmail = process.env.BOOTSTRAP_SUPER_ADMIN_EMAIL?.trim();
  const bootstrapPassword = process.env.BOOTSTRAP_SUPER_ADMIN_PASSWORD?.trim();

  let adminUser = await prisma.user.findFirst({
    where: { role: UserRole.SUPER_ADMIN },
    orderBy: { createdAt: 'asc' },
  });

  if (bootstrapEmail && bootstrapPassword) {
    adminUser = await provisionSuperAdmin(prisma, {
      email: bootstrapEmail,
      password: bootstrapPassword,
      name: process.env.BOOTSTRAP_SUPER_ADMIN_NAME ?? 'Platform Super Administrator',
      source: 'seed-env-bootstrap',
      requirePasswordRotation: true,
      strictPasswordPolicy: true,
    });
  } else if (isProduction && !adminUser) {
    throw new Error(
      'Production seed aborted: no SUPER_ADMIN account exists and BOOTSTRAP_SUPER_ADMIN_EMAIL / BOOTSTRAP_SUPER_ADMIN_PASSWORD are not set. Run `pnpm --filter @superapp/backend-api prisma:provision-admin`.',
    );
  } else if (allowDemoSeed && !adminUser) {
    const devSeedPassword =
      process.env.SEED_DEMO_PASSWORD?.trim() ||
      (await import('node:crypto')).randomBytes(12).toString('base64url');
    if (!process.env.SEED_DEMO_PASSWORD?.trim()) {
      console.log(
        `[seed] Generated non-predictable dev SUPER_ADMIN password for admin@superapp.local: ${devSeedPassword}`,
      );
    }
    const devAdminHash = await bcrypt.hash(devSeedPassword, 10);
    adminUser = await prisma.user.upsert({
      where: { email: 'admin@superapp.local' },
      update: {},
      create: {
        name: 'SuperApp Platform Admin',
        email: 'admin@superapp.local',
        phone: '+91-9000000001',
        passwordHash: devAdminHash,
        role: UserRole.SUPER_ADMIN,
        emailVerified: true,
        phoneVerified: true,
        passwordRotationRequired: true,
      },
    });
    await prisma.adminProfile.upsert({
      where: { userId: adminUser.id },
      update: {},
      create: {
        userId: adminUser.id,
        department: 'Core Governance',
        designation: 'Chief Platform Architect',
        superAccess: true,
      },
    });
    await ensureUserRole(adminUser.id, UserRole.SUPER_ADMIN, true);
    await prisma.auditLog.create({
      data: {
        actorId: adminUser.id,
        action: 'ADMIN_ACCOUNT_PROVISIONED',
        entityType: 'User',
        entityId: adminUser.id,
        metadata: {
          email: adminUser.email,
          provisioningSource: 'dev-demo-seed',
          passwordRotationRequired: true,
        },
      },
    });
  }

  const groceryCategory = await prisma.category.findUnique({ where: { slug: 'grocery' } });
  const homeCategory = await prisma.category.findUnique({ where: { slug: 'home-services' } });

  if (allowDemoSeed) {
    const devSeedPassword =
      process.env.SEED_DEMO_PASSWORD?.trim() ||
      (await import('node:crypto')).randomBytes(12).toString('base64url');
    const demoPasswordHash = await bcrypt.hash(devSeedPassword, 10);

    const vendorUser = await prisma.user.upsert({
      where: { email: 'vendor@superapp.local' },
      update: {},
      create: {
        name: 'FreshBasket Merchant',
        email: 'vendor@superapp.local',
        phone: '+91-9000000002',
        passwordHash: demoPasswordHash,
        role: UserRole.VENDOR,
        emailVerified: true,
        phoneVerified: true,
      },
    });

    const customerUser = await prisma.user.upsert({
      where: { email: 'customer@superapp.local' },
      update: {},
      create: {
        name: 'Aarav Sharma',
        email: 'customer@superapp.local',
        phone: '+91-9000000003',
        passwordHash: demoPasswordHash,
        role: UserRole.CUSTOMER,
        emailVerified: true,
        phoneVerified: true,
      },
    });

    await prisma.customerProfile.upsert({
      where: { userId: customerUser.id },
      update: {},
      create: {
        userId: customerUser.id,
        defaultCity: 'Bengaluru',
        defaultArea: 'Indiranagar',
        membershipTier: 'PLUS_PREVIEW',
      },
    });

    await ensureUserRole(vendorUser.id, UserRole.VENDOR, true);
    await ensureUserRole(customerUser.id, UserRole.CUSTOMER, true);

    if (groceryCategory) {
      const vendor = await prisma.vendor.upsert({
        where: { userId: vendorUser.id },
        update: {
          state: 'Karnataka',
          latitude: 12.9784,
          longitude: 77.6408,
          isDemoData: true,
        },
        create: {
          userId: vendorUser.id,
          businessName: 'Indiranagar Fresh Mart (Demo)',
          ownerName: 'FreshBasket Merchant',
          email: 'vendor@superapp.local',
        phone: '+91-9000000002',
        city: 'Bengaluru',
        state: 'Karnataka',
        address: '100 Feet Road, Indiranagar',
        latitude: 12.9784,
        longitude: 77.6408,
        categoryId: groceryCategory.id,
        status: VendorStatus.APPROVED,
        isVerified: true,
        isDemoData: true,
        rating: 4.8,
      },
    });

    await prisma.product.upsert({
      where: { sku: 'GRC-1042' },
      update: {},
      create: {
        vendorId: vendor.id,
        categoryId: groceryCategory.id,
        sku: 'GRC-1042',
        name: 'Farm Harvest Organic Veg Basket',
        description: '5 kg fresh seasonal produce pack',
        price: 299,
        mrp: 399,
        unit: '5 kg pack',
        stock: 42,
      },
    });

    if (homeCategory) {
      const existingSrv = await prisma.vendorService.findFirst({
        where: { vendorId: vendor.id, name: 'Split AC Deep Foam Service' },
      });
      if (!existingSrv) {
        await prisma.vendorService.create({
          data: {
            vendorId: vendor.id,
            categoryId: homeCategory.id,
            name: 'Split AC Deep Foam Service',
            description: 'Jet foam wash and gas pressure check',
            basePrice: 599,
            durationLabel: '60 mins',
          },
        });
      }
    }
  }

  // 4. Gujarat Regional Demo Vendors across 7 Cities (Idempotent)
  const gujaratDemoVendors: Array<{
    key: string;
    email: string;
    phone: string;
    businessName: string;
    ownerName: string;
    city: string;
    area: string;
    pincode: string;
    address: string;
    latitude: number;
    longitude: number;
    categorySlug: string;
    description: string;
    rating: number;
    services?: Array<{ name: string; description: string; basePrice: number; durationLabel: string; categorySlug?: string }>;
    products?: Array<{ sku: string; name: string; description: string; price: number; mrp: number; unit: string; stock: number; categorySlug?: string }>;
  }> = [
    {
      key: 'amd-thali',
      email: 'demo.sabarmati.thali@gujarat.superapp.local',
      phone: '+91-9825010001',
      businessName: 'Sabarmati Heritage Thali House (Demo)',
      ownerName: 'Harshad Patel',
      city: 'Ahmedabad',
      area: 'Navrangpura',
      pincode: '380009',
      address: 'C.G. Road, Navrangpura, Ahmedabad',
      latitude: 23.0258,
      longitude: 72.5792,
      categorySlug: 'restaurants-dine-in',
      description: 'Authentic Gujarati Thali restaurant, Kathiyawadi farsan, and family dine-in in Ahmedabad.',
      rating: 4.9,
      services: [
        {
          name: 'Authentic Gujarati Thali & Family Restaurant Table',
          description: 'Unlimited seasonal Gujarati thali, dal baati, rotli & sweets at Sabarmati Heritage Restaurant.',
          basePrice: 360,
          durationLabel: 'Dine-In / 30 min takeaway',
        },
      ],
    },
    {
      key: 'amd-drive',
      email: 'demo.karnavati.cars@gujarat.superapp.local',
      phone: '+91-9825010002',
      businessName: 'Karnavati Self-Drive Car & Taxi Hub (Demo)',
      ownerName: 'Dhruv Shah',
      city: 'Ahmedabad',
      area: 'SG Highway',
      pincode: '380015',
      address: 'Iscon Cross Road, SG Highway, Ahmedabad',
      latitude: 23.0145,
      longitude: 72.5078,
      categorySlug: 'car-rental-self-drive',
      description: 'Verified self-drive cars, city cabs, and airport taxi rentals in Ahmedabad.',
      rating: 4.8,
      services: [
        {
          name: 'Self-Drive Car Rental & Airport Express Taxi',
          description: 'Clean sedans and SUVs available for hourly self-drive car rental or chauffeur cab pickup.',
          basePrice: 1299,
          durationLabel: 'Daily / Hourly',
          categorySlug: 'car-rental-self-drive',
        },
        {
          name: 'Intracity Express Cab & Taxi Pickup',
          description: 'Instant sedan and hatchback cab ride across Ahmedabad & Gandhinagar.',
          basePrice: 199,
          durationLabel: '5 min ETA',
          categorySlug: 'cabs-autos',
        },
      ],
    },
    {
      key: 'amd-movers',
      email: 'demo.amdavad.movers@gujarat.superapp.local',
      phone: '+91-9825010003',
      businessName: 'Amdavad SafeShift Packers & Movers (Demo)',
      ownerName: 'Mahesh Prajapati',
      city: 'Ahmedabad',
      area: 'Thaltej',
      pincode: '380054',
      address: 'Drive-In Road, Thaltej, Ahmedabad',
      latitude: 23.0419,
      longitude: 72.5482,
      categorySlug: 'packers-movers',
      description: 'House shifting, apartment relocation, office moving and courier truck services in Ahmedabad.',
      rating: 4.8,
      services: [
        {
          name: 'Home & House Shifting Packers and Movers (1–3 BHK)',
          description: 'Complete house shifting crew with bubble wrap packing, loading and closed truck relocation.',
          basePrice: 3800,
          durationLabel: 'Half-Day Move',
        },
      ],
    },
    {
      key: 'amd-hospital',
      email: 'demo.sghighway.hospital@gujarat.superapp.local',
      phone: '+91-9825010004',
      businessName: 'SG Highway Multi-Speciality Hospital & Doctors (Demo)',
      ownerName: 'Dr. Kavita Desai',
      city: 'Ahmedabad',
      area: 'Bodakdev',
      pincode: '380054',
      address: 'Judges Bungalow Road, Bodakdev, Ahmedabad',
      latitude: 23.0381,
      longitude: 72.5122,
      categorySlug: 'hospitals-clinics',
      description: '24x7 emergency hospital, specialist doctors, cardiology OPD and trauma ambulance support.',
      rating: 4.9,
      services: [
        {
          name: 'Multi-Speciality Hospital OPD & Doctor Consultation',
          description: 'In-clinic doctor appointment, general physician, cardiology & 24x7 diagnostic support.',
          basePrice: 550,
          durationLabel: '30 mins OPD',
          categorySlug: 'doctor-consultation',
        },
        {
          name: '24x7 Emergency ICU Ambulance & Trauma Care',
          description: 'GPS-tracked cardiac ambulance dispatch integrated with 108/112 emergency triage.',
          basePrice: 950,
          durationLabel: '12 min dispatch',
          categorySlug: 'emergency-help',
        },
      ],
    },
    {
      key: 'gnr-fixit',
      email: 'demo.giftcity.fixit@gujarat.superapp.local',
      phone: '+91-9825010005',
      businessName: 'GIFT City FixIt Plumber & Electrician Pros (Demo)',
      ownerName: 'Jayesh Parmar',
      city: 'Gandhinagar',
      area: 'Sector 11',
      pincode: '382011',
      address: 'Infocity & Sector 11, Gandhinagar',
      latitude: 23.2121,
      longitude: 72.6415,
      categorySlug: 'plumbing-electrical',
      description: 'Verified plumber and electrician technicians serving Gandhinagar and GIFT City.',
      rating: 4.8,
      services: [
        {
          name: 'Doorstep Plumber Pipe Leak & Tap Installation',
          description: 'Certified plumber for concealed pipe leak, washbasin valve & bathroom fittings.',
          basePrice: 229,
          durationLabel: '45 mins arrival',
        },
        {
          name: 'Certified Electrician Wiring, MCB & Fan Repair',
          description: 'Licensed electrician for inverter connection, switchboard & short-circuit troubleshooting.',
          basePrice: 199,
          durationLabel: '45 mins arrival',
        },
      ],
    },
    {
      key: 'gnr-grocery',
      email: 'demo.capital.grocery@gujarat.superapp.local',
      phone: '+91-9825010006',
      businessName: 'Capital Greens Gir Grocery & Kirana Mart (Demo)',
      ownerName: 'Nitin Modi',
      city: 'Gandhinagar',
      area: 'Kudasan',
      pincode: '382421',
      address: 'Kudasan Main Road, Gandhinagar',
      latitude: 23.1924,
      longitude: 72.642,
      categorySlug: 'fresh-produce-dairy',
      description: 'Quick grocery delivery of fresh Gir dairy, vegetables and staples in Gandhinagar.',
      rating: 4.8,
      products: [
        {
          sku: 'GJ-GRC-101',
          name: 'Gir Cow A2 Milk & Fresh Vegetable Grocery Basket',
          description: 'Daily farm grocery combo with 2L A2 milk, tomatoes, coriander & seasonal greens.',
          price: 249,
          mrp: 310,
          unit: 'Combo Pack',
          stock: 60,
        },
      ],
    },
    {
      key: 'srt-cinema',
      email: 'demo.tapi.cinema@gujarat.superapp.local',
      phone: '+91-9825010007',
      businessName: 'Tapi Multiplex & IMAX Movie Hub (Demo)',
      ownerName: 'Rohan Gandhi',
      city: 'Surat',
      area: 'Vesu',
      pincode: '395007',
      address: 'VIP Road, Vesu, Surat',
      latitude: 21.1582,
      longitude: 72.7712,
      categorySlug: 'movies-cinema-imax',
      description: 'IMAX movie cinema screens, Dolby Atmos shows and live entertainment booking in Surat.',
      rating: 4.8,
      services: [
        {
          name: 'Evening IMAX & Dolby Movie Ticket Pass',
          description: 'Select live cinema seats for Gujarati, Hindi & Hollywood blockbuster movies.',
          basePrice: 280,
          durationLabel: 'Showtime Seat',
        },
      ],
    },
    {
      key: 'srt-ambulance',
      email: 'demo.diamond.ambulance@gujarat.superapp.local',
      phone: '+91-9825010008',
      businessName: 'Diamond City Rapid Ambulance & Pharmacy (Demo)',
      ownerName: 'Dr. Snehal Bhatt',
      city: 'Surat',
      area: 'Adajan',
      pincode: '395009',
      address: 'L.P. Savani Road, Adajan, Surat',
      latitude: 21.186,
      longitude: 72.8124,
      categorySlug: 'emergency-help',
      description: '24x7 emergency ambulance support and licensed medicine pharmacy in Surat.',
      rating: 4.9,
      services: [
        {
          name: 'Rapid Cardiac Ambulance & Hospital Transfer',
          description: 'Ventilator & paramedic-equipped emergency ambulance service alongside 108/112.',
          basePrice: 850,
          durationLabel: '10 min dispatch',
          categorySlug: 'emergency-help',
        },
      ],
      products: [
        {
          sku: 'GJ-MED-201',
          name: 'Emergency Home First-Aid & OTC Medicine Box',
          description: 'Authorized pharmacy starter kit with bandages, antiseptic & paracetamol tablets.',
          price: 349,
          mrp: 425,
          unit: '1 Kit',
          stock: 35,
          categorySlug: 'online-pharmacy',
        },
      ],
    },
    {
      key: 'bdq-autocare',
      email: 'demo.sayaji.autocare@gujarat.superapp.local',
      phone: '+91-9825010009',
      businessName: 'Sayaji AutoCare Car Repair & Roadside Garage (Demo)',
      ownerName: 'Prakash Solanki',
      city: 'Vadodara',
      area: 'Alkapuri',
      pincode: '390007',
      address: 'RC Dutt Road, Alkapuri, Vadodara',
      latitude: 22.3119,
      longitude: 73.172,
      categorySlug: 'car-repair-servicing',
      description: 'Trusted car repair workshop, periodic car servicing, wheel alignment & highway roadside help.',
      rating: 4.8,
      services: [
        {
          name: 'Full Periodic Car Repair, Oil & AC Servicing',
          description: '40-point car garage inspection, synthetic oil change, brake pads & AC gas check.',
          basePrice: 2399,
          durationLabel: '3 hrs pickup',
        },
        {
          name: '24x7 Car Breakdown & Highway Roadside Mechanic',
          description: 'Flat tyre puncture repair, battery jump-start and flatbed car towing around Vadodara.',
          basePrice: 499,
          durationLabel: '25 min ETA',
          categorySlug: 'roadside-assistance-rsa',
        },
      ],
    },
    {
      key: 'bdq-carpentry',
      email: 'demo.alkapuri.woodsalon@gujarat.superapp.local',
      phone: '+91-9825010010',
      businessName: 'Alkapuri Carpenter & Home Salon Collective (Demo)',
      ownerName: 'Meera Barot',
      city: 'Vadodara',
      area: 'Race Course',
      pincode: '390007',
      address: 'Race Course Circle, Vadodara',
      latitude: 22.3088,
      longitude: 73.1684,
      categorySlug: 'carpentry-painting',
      description: 'Home carpenter woodwork, modular cabinet repair and home grooming stylists in Vadodara.',
      rating: 4.7,
      services: [
        {
          name: 'Master Carpenter Door, Wardrobe & Woodwork Fix',
          description: 'Precision hinge repair, drawer channel replacement & furniture assembly at home.',
          basePrice: 299,
          durationLabel: '60 mins visit',
          categorySlug: 'carpentry-painting',
        },
        {
          name: 'Home Haircut, Spa & Bridal Salon Session',
          description: 'Certified beauty salon stylists with sanitized single-use kits at home.',
          basePrice: 549,
          durationLabel: '75 mins session',
          categorySlug: 'salon-laundry-home',
        },
      ],
    },
    {
      key: 'raj-food',
      email: 'demo.kathiyawad.food@gujarat.superapp.local',
      phone: '+91-9825010011',
      businessName: 'Kathiyawad Spice Kitchen & Restaurant (Demo)',
      ownerName: 'Kishore Jadeja',
      city: 'Rajkot',
      area: 'Kalawad Road',
      pincode: '360005',
      address: 'Kalawad Road, Rajkot',
      latitude: 22.2901,
      longitude: 70.785,
      categorySlug: 'restaurants-dine-in',
      description: 'Famous Kathiyawadi food, bajra rotlo, sev tamatar & restaurant delivery in Rajkot.',
      rating: 4.9,
      services: [
        {
          name: 'Special Kathiyawadi Dinner Thali & Live Food Feast',
          description: 'Hot ringna oro, bajra rotlo, khichdi-kadhi & chaas served in dine-in or takeaway.',
          basePrice: 280,
          durationLabel: '25 mins hot food',
        },
      ],
    },
    {
      key: 'raj-education',
      email: 'demo.saurashtra.tutors@gujarat.superapp.local',
      phone: '+91-9825010012',
      businessName: 'Saurashtra Scholar Tutors & Coding Hub (Demo)',
      ownerName: 'Prof. Bhavesh Mehta',
      city: 'Rajkot',
      area: 'University Road',
      pincode: '360005',
      address: 'University Road, Rajkot',
      latitude: 22.2856,
      longitude: 70.7749,
      categorySlug: 'home-tutors-k12',
      description: 'Home tutors, JEE/NEET coaching and job-ready software courses across Rajkot.',
      rating: 4.8,
      services: [
        {
          name: 'Maths & Science Home Tutor Trial (GSEB / CBSE)',
          description: 'Verified subject tutor for Class 8–12 board exams & foundational test prep.',
          basePrice: 699,
          durationLabel: '60 mins trial',
        },
      ],
    },
    {
      key: 'ana-agro',
      email: 'demo.charotar.agro@gujarat.superapp.local',
      phone: '+91-9825010013',
      businessName: 'Charotar Dairy & Farm Agro Kendra (Demo)',
      ownerName: 'Rameshbhai Chauhan',
      city: 'Anand',
      area: 'Vidyanagar',
      pincode: '388120',
      address: 'Mota Bazaar, Vallabh Vidyanagar, Anand',
      latitude: 22.5562,
      longitude: 72.9211,
      categorySlug: 'seeds-fertilizers-inputs',
      description: 'Authorized farm seeds, bio-fertilizers and tractor equipment rental desk in Anand.',
      rating: 4.8,
      products: [
        {
          sku: 'GJ-AGR-301',
          name: 'Certified Hybrid Crop Seeds & Organic Bio-Fertilizer Pack',
          description: 'Lab-tested high-germination agricultural seeds with drip nutrient kit.',
          price: 890,
          mrp: 1050,
          unit: '5 kg bag',
          stock: 80,
        },
      ],
      services: [
        {
          name: 'Tractor & Rotavator Hourly Farm Rental',
          description: 'Field ploughing and harvester equipment with trained operator near Anand.',
          basePrice: 650,
          durationLabel: 'Per Hour',
          categorySlug: 'tractor-farm-equipment',
        },
      ],
    },
    {
      key: 'ana-realestate',
      email: 'demo.vidyanagar.homes@gujarat.superapp.local',
      phone: '+91-9825010014',
      businessName: 'Vidyanagar Real Estate & Student Rentals (Demo)',
      ownerName: 'Sonal Trivedi',
      city: 'Anand',
      area: 'Vidyanagar Road',
      pincode: '388120',
      address: 'Bhaikaka Statue Circle, Anand',
      latitude: 22.5529,
      longitude: 72.9238,
      categorySlug: 'residential-rent-flats',
      description: 'Zero-brokerage 2 BHK flats, student PGs and real estate listings in Anand.',
      rating: 4.7,
      services: [
        {
          name: '2 BHK Family Apartment & Student PG Property Tour',
          description: 'Verified real estate site visit for furnished flats & student hostels near Vidyanagar.',
          basePrice: 0,
          durationLabel: 'Free Property Visit',
        },
      ],
    },
    {
      key: 'bhv-hotel',
      email: 'demo.nilambaug.hotel@gujarat.superapp.local',
      phone: '+91-9825010015',
      businessName: 'Nilambaug Heritage Hotel & Travel Desk (Demo)',
      ownerName: 'Yuvrajsinh Gohil',
      city: 'Bhavnagar',
      area: 'Nilambaug Circle',
      pincode: '364002',
      address: 'Waghawadi Road, Nilambaug, Bhavnagar',
      latitude: 21.758,
      longitude: 72.1422,
      categorySlug: 'hotels-holidays',
      description: 'Heritage hotel stays, Velavadar tour guides and holiday rooms in Bhavnagar.',
      rating: 4.9,
      services: [
        {
          name: 'Deluxe Heritage Hotel Room & Breakfast Stay',
          description: 'Garden-view AC hotel room stay with guided Velavadar National Park tour option.',
          basePrice: 3299,
          durationLabel: '1 Night Stay',
        },
      ],
    },
    {
      key: 'bhv-shopping',
      email: 'demo.coastal.electronics@gujarat.superapp.local',
      phone: '+91-9825010016',
      businessName: 'Saurashtra Electronics & Coastal Grocery Hub (Demo)',
      ownerName: 'Vikas Ruparel',
      city: 'Bhavnagar',
      area: 'Waghawadi Road',
      pincode: '364001',
      address: 'Waghawadi Road, Bhavnagar',
      latitude: 21.7688,
      longitude: 72.1552,
      categorySlug: 'electronics-mobiles-laptops',
      description: 'Verified electronics gadgets, smart home lighting and Bhavnagar grocery essentials.',
      rating: 4.7,
      products: [
        {
          sku: 'GJ-SHP-401',
          name: 'Smart Wi-Fi LED Bulb & Surge Protector Electronics Kit',
          description: 'Voice-compatible 12W RGB bulb and 4-socket surge guard for home study & office.',
          price: 899,
          mrp: 1299,
          unit: 'Combo Kit',
          stock: 48,
        },
        {
          sku: 'GJ-GRC-402',
          name: 'Saurashtra Farm Groundnut Oil & Millet Grocery Pack',
          description: 'Cold-pressed groundnut oil (1L) and organic bajra millet daily grocery bundle.',
          price: 420,
          mrp: 495,
          unit: '2.5 kg pack',
          stock: 55,
          categorySlug: 'staples-pantry-essentials',
        },
      ],
    },
  ];

  for (const demo of gujaratDemoVendors) {
    const primaryCat = await prisma.category.findUnique({ where: { slug: demo.categorySlug } });
    if (!primaryCat) continue;

    const u = await prisma.user.upsert({
      where: { email: demo.email },
      update: { name: demo.ownerName, phone: demo.phone, role: UserRole.VENDOR, isActive: true },
      create: {
        name: demo.ownerName,
        email: demo.email,
        phone: demo.phone,
        passwordHash: demoPasswordHash,
        role: UserRole.VENDOR,
        emailVerified: true,
        phoneVerified: true,
      },
    });

    const existingAddr = await prisma.address.findFirst({
      where: { userId: u.id, label: 'Business' },
    });
    if (existingAddr) {
      await prisma.address.update({
        where: { id: existingAddr.id },
        data: {
          line1: demo.address,
          area: demo.area,
          city: demo.city,
          state: 'Gujarat',
          pincode: demo.pincode,
          latitude: demo.latitude,
          longitude: demo.longitude,
          isDefault: true,
        },
      });
    } else {
      await prisma.address.create({
        data: {
          userId: u.id,
          label: 'Business',
          line1: demo.address,
          area: demo.area,
          city: demo.city,
          state: 'Gujarat',
          pincode: demo.pincode,
          latitude: demo.latitude,
          longitude: demo.longitude,
          isDefault: true,
        },
      });
    }

    const v = await prisma.vendor.upsert({
      where: { userId: u.id },
      update: {
        businessName: demo.businessName,
        ownerName: demo.ownerName,
        phone: demo.phone,
        city: demo.city,
        state: 'Gujarat',
        address: demo.address,
        latitude: demo.latitude,
        longitude: demo.longitude,
        description: demo.description,
        categoryId: primaryCat.id,
        status: VendorStatus.APPROVED,
        isVerified: true,
        isDemoData: true,
        rating: demo.rating,
      },
      create: {
        userId: u.id,
        businessName: demo.businessName,
        ownerName: demo.ownerName,
        email: demo.email,
        phone: demo.phone,
        city: demo.city,
        state: 'Gujarat',
        address: demo.address,
        latitude: demo.latitude,
        longitude: demo.longitude,
        description: demo.description,
        categoryId: primaryCat.id,
        status: VendorStatus.APPROVED,
        isVerified: true,
        isDemoData: true,
        rating: demo.rating,
      },
    });

    for (const srv of demo.services ?? []) {
      const cat = srv.categorySlug
        ? await prisma.category.findUnique({ where: { slug: srv.categorySlug } })
        : primaryCat;
      if (!cat) continue;

      const existingSrv = await prisma.vendorService.findFirst({
        where: { vendorId: v.id, name: srv.name },
      });
      if (existingSrv) {
        await prisma.vendorService.update({
          where: { id: existingSrv.id },
          data: {
            categoryId: cat.id,
            description: srv.description,
            basePrice: srv.basePrice,
            durationLabel: srv.durationLabel,
            isActive: true,
          },
        });
      } else {
        await prisma.vendorService.create({
          data: {
            vendorId: v.id,
            categoryId: cat.id,
            name: srv.name,
            description: srv.description,
            basePrice: srv.basePrice,
            durationLabel: srv.durationLabel,
            isActive: true,
          },
        });
      }
    }

    for (const prod of demo.products ?? []) {
      const cat = prod.categorySlug
        ? await prisma.category.findUnique({ where: { slug: prod.categorySlug } })
        : primaryCat;
      if (!cat) continue;

      await prisma.product.upsert({
        where: { sku: prod.sku },
        update: {
          vendorId: v.id,
          categoryId: cat.id,
          name: prod.name,
          description: prod.description,
          price: prod.price,
          mrp: prod.mrp,
          unit: prod.unit,
          stock: prod.stock,
          isActive: true,
        },
        create: {
          vendorId: v.id,
          categoryId: cat.id,
          sku: prod.sku,
          name: prod.name,
          description: prod.description,
          price: prod.price,
          mrp: prod.mrp,
          unit: prod.unit,
          stock: prod.stock,
          isActive: true,
        },
      });
    }
  }

  await prisma.coupon.upsert({
    where: { code: 'SUPERSTART' },
    update: {},
    create: {
      code: 'SUPERSTART',
      title: 'Flat ₹100 Off Preview Pass',
      description: 'Valid on orders ₹399 and above',
      discountType: DiscountType.FLAT,
      discountValue: 100,
      minOrderAmount: 399,
      validUntil: new Date('2027-12-31T23:59:59Z'),
    },
  });

  await prisma.coupon.upsert({
    where: { code: 'BLINK20' },
    update: {},
    create: {
      code: 'BLINK20',
      title: '20% Instant Savings',
      description: 'Up to ₹150 off across quick commerce and services',
      discountType: DiscountType.PERCENT,
      discountValue: 20,
      maxDiscount: 150,
      minOrderAmount: 199,
      validUntil: new Date('2027-12-31T23:59:59Z'),
    },
  });
  } // end allowDemoSeed catalog block

  await prisma.membershipPlan.updateMany({
    where: { code: { in: ['PLUS_CORE', 'PLUS_FAMILY'] } },
    data: { isActive: false },
  });

  for (const plan of MEMBERSHIP_TIER_DEFINITIONS) {
    await prisma.membershipPlan.upsert({
      where: { code: plan.code },
      update: {
        name: plan.name,
        tagline: plan.tagline,
        monthlyPrice: plan.monthlyPrice,
        annualPrice: plan.annualPrice,
        benefits: plan.benefits,
        isActive: true,
      },
      create: {
        code: plan.code,
        name: plan.name,
        tagline: plan.tagline,
        monthlyPrice: plan.monthlyPrice,
        annualPrice: plan.annualPrice,
        benefits: plan.benefits,
        isActive: true,
      },
    });
  }

  // 4. Phase 2 Foundation: Serviceable Location Zones & Non-Prod Demo Providers/Documents
  for (let i = 0; i < SUPPORTED_LOCATIONS.length; i += 1) {
    const loc = SUPPORTED_LOCATIONS[i];
    await prisma.locationZone.upsert({
      where: { slug: loc.id },
      update: {
        name: `${loc.city} — ${loc.area}`,
        city: loc.city,
        state: loc.state,
        latitude: loc.latitude,
        longitude: loc.longitude,
        serviceRadiusKm: 25,
        isServiceable: true,
        displayOrder: i + 1,
      },
      create: {
        slug: loc.id,
        name: `${loc.city} — ${loc.area}`,
        city: loc.city,
        state: loc.state,
        pincodes: [],
        latitude: loc.latitude,
        longitude: loc.longitude,
        serviceRadiusKm: 25,
        isServiceable: true,
        displayOrder: i + 1,
      },
    });
  }

  if (allowDemoSeed) {
    const devSeedPassword =
      process.env.SEED_DEMO_PASSWORD?.trim() ||
      (await import('node:crypto')).randomBytes(12).toString('base64url');
    const demoPasswordHash = await bcrypt.hash(devSeedPassword, 10);

    const opsAdminUser = await prisma.user.upsert({
      where: { email: 'ops-admin@superapp.local' },
      update: {},
      create: {
        name: 'Operations Moderator',
        email: 'ops-admin@superapp.local',
        phone: '+91-9000000004',
        passwordHash: demoPasswordHash,
        role: UserRole.ADMIN,
        emailVerified: true,
        phoneVerified: true,
        passwordRotationRequired: true,
      },
    });
    await prisma.adminProfile.upsert({
      where: { userId: opsAdminUser.id },
      update: {},
      create: {
        userId: opsAdminUser.id,
        department: 'Trust & Compliance',
        designation: 'Operations Admin',
        superAccess: false,
      },
    });
    await ensureUserRole(opsAdminUser.id, UserRole.ADMIN, true);

    const providerUser = await prisma.user.upsert({
      where: { email: 'provider@superapp.local' },
      update: {},
      create: {
        name: 'Dr. Kavita Rao (Demo Specialist)',
        email: 'provider@superapp.local',
        phone: '+91-9000000005',
        passwordHash: demoPasswordHash,
        role: UserRole.SERVICE_PROVIDER,
        emailVerified: true,
        phoneVerified: true,
      },
    });
    await ensureUserRole(providerUser.id, UserRole.SERVICE_PROVIDER, true);
    await ensureUserRole(providerUser.id, UserRole.DOCTOR, false);

    const healthcareCategory = await prisma.category.findUnique({ where: { slug: 'healthcare' } });
    await prisma.serviceProviderProfile.upsert({
      where: { userId: providerUser.id },
      update: {
        providerRole: UserRole.SERVICE_PROVIDER,
        categoryId: healthcareCategory?.id ?? homeCategory?.id ?? null,
        displayName: 'Dr. Kavita Rao — Wellness & Home Care (Demo)',
        headline: 'Multi-role demo service provider & general consultation specialist',
        licenseNumber: 'DEMO-MED-2026-001',
        regulatoryBody: healthcareCategory?.regulatoryBody ?? RegulatoryBody.NONE,
        verificationStatus: VendorStatus.APPROVED,
        isVerified: true,
        isDemoData: true,
        city: 'Bengaluru',
        state: 'Karnataka',
        latitude: 12.9784,
        longitude: 77.6408,
      },
      create: {
        userId: providerUser.id,
        providerRole: UserRole.SERVICE_PROVIDER,
        categoryId: healthcareCategory?.id ?? homeCategory?.id ?? null,
        displayName: 'Dr. Kavita Rao — Wellness & Home Care (Demo)',
        headline: 'Multi-role demo service provider & general consultation specialist',
        licenseNumber: 'DEMO-MED-2026-001',
        regulatoryBody: healthcareCategory?.regulatoryBody ?? RegulatoryBody.NONE,
        verificationStatus: VendorStatus.APPROVED,
        isVerified: true,
        isDemoData: true,
        city: 'Bengaluru',
        state: 'Karnataka',
        latitude: 12.9784,
        longitude: 77.6408,
      },
    });

    await prisma.documentRecord.upsert({
      where: { storageKey: 'demo/provider-medical-license-sample.pdf' },
      update: {},
      create: {
        ownerId: providerUser.id,
        documentType: DocumentType.MEDICAL_LICENSE,
        originalFilename: 'provider-medical-license-sample.pdf',
        storageKey: 'demo/provider-medical-license-sample.pdf',
        storageProvider: 'LOCAL',
        mimeType: 'application/pdf',
        sizeBytes: 1024,
        sha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
        scanStatus: 'CLEAN',
        scannedAt: new Date(),
        verificationStatus: DocumentVerificationStatus.VERIFIED,
        verifiedById: adminUser?.id ?? null,
        verifiedAt: new Date(),
        metadata: { isDemoData: true },
      },
    });

    const demoVendorAccount = await prisma.vendor.findUnique({ where: { email: 'vendor@superapp.local' } });
    if (demoVendorAccount) {
      const existingBiz = await prisma.businessProfile.findFirst({
        where: { ownerUserId: demoVendorAccount.userId, vendorId: demoVendorAccount.id },
      });
      if (!existingBiz) {
        await prisma.businessProfile.create({
          data: {
            ownerUserId: demoVendorAccount.userId,
            vendorId: demoVendorAccount.id,
            legalName: 'FreshBasket Hyperlocal Retail Pvt. Ltd. (Demo)',
            tradeName: 'FreshBasket Merchant',
            registrationType: 'PRIVATE_LIMITED',
            gstin: demoVendorAccount.gstin,
            supportEmail: 'vendor@superapp.local',
            supportPhone: '+91-9000000002',
            registeredAddress: demoVendorAccount.address,
            city: demoVendorAccount.city,
            state: demoVendorAccount.state,
            verificationStatus: DocumentVerificationStatus.VERIFIED,
            verifiedAt: new Date(),
            isDemoData: true,
          },
        });
      }

      await prisma.documentRecord.upsert({
        where: { storageKey: 'demo/freshbasket-gst-sample.pdf' },
        update: {},
        create: {
          ownerId: demoVendorAccount.userId,
          vendorId: demoVendorAccount.id,
          documentType: DocumentType.GST_CERTIFICATE,
          originalFilename: 'freshbasket-gst-sample.pdf',
          storageKey: 'demo/freshbasket-gst-sample.pdf',
          storageProvider: 'LOCAL',
          mimeType: 'application/pdf',
          sizeBytes: 1024,
          sha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
          scanStatus: 'CLEAN',
          scannedAt: new Date(),
          verificationStatus: DocumentVerificationStatus.VERIFIED,
          verifiedById: adminUser?.id ?? null,
          verifiedAt: new Date(),
          metadata: { isDemoData: true },
        },
      });
    }
  } // end allowDemoSeed provider/document block

  console.log('Seed completed cleanly.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
