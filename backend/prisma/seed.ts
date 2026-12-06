import { PrismaClient, UserRoleType } from '@prisma/client';
import dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient();

export const SYSTEM_PERMISSIONS = [
  { code: 'manage_products', name: 'Manage Products', description: 'Create, edit, price, and manage catalogue products and images' },
  { code: 'manage_orders', name: 'Manage Orders', description: 'Accept, reject, and manage jewellery order requests' },
  { code: 'update_delivery_status', name: 'Update Delivery Status', description: 'Advance order manufacturing and dispatch statuses' },
  { code: 'view_retailers', name: 'View Retailers', description: 'View registered retailer shops and verification documents' },
  { code: 'manage_retailers', name: 'Manage Retailers', description: 'Approve, reject, suspend, or configure retailer permissions' },
  { code: 'view_reports', name: 'View Reports', description: 'View wholesale analytics and retailer-wise transaction reports' },
  { code: 'view_audit_logs', name: 'View Audit Logs', description: 'Inspect security and operational audit history' },
  { code: 'manage_staff', name: 'Manage Staff', description: 'Create staff accounts and assign staff permissions' },
  { code: 'manage_settings', name: 'Manage Settings', description: 'Configure wholesaler platform settings' },
];

export const JEWELLERY_CATEGORIES = [
  { slug: 'gold-rings', name: 'Gold rings', description: '22K and 18K hallmark wholesale gold rings', sortOrder: 1 },
  { slug: 'gold-chains', name: 'Gold chains', description: 'Machine-made and handcrafted wholesale gold chains', sortOrder: 2 },
  { slug: 'necklaces', name: 'Necklaces', description: 'Bridal, choker, and daily-wear gold necklaces', sortOrder: 3 },
  { slug: 'bangles', name: 'Bangles', description: 'Traditional and contemporary wholesale gold bangles', sortOrder: 4 },
  { slug: 'bracelets', name: 'Bracelets', description: 'Men and women solid gold bracelets and kadas', sortOrder: 5 },
  { slug: 'earrings', name: 'Earrings', description: 'Jhumkas, studs, drops, and chandbalis', sortOrder: 6 },
  { slug: 'pendants', name: 'Pendants', description: 'Religious, floral, and solitaire-ready gold pendants', sortOrder: 7 },
  { slug: 'wedding-jewellery', name: 'Wedding jewellery', description: 'Complete bridal sets and mangalsutras', sortOrder: 8 },
  { slug: 'antique-jewellery', name: 'Antique jewellery', description: 'Temple, nakshi, and heritage antique gold collections', sortOrder: 9 },
];

async function main() {
  console.log('Seeding GoldLink database...');

  // 1. Upsert Roles
  const superAdminRole = await prisma.role.upsert({
    where: { code: 'SUPER_ADMIN' },
    update: { name: 'Super Admin / Wholesaler', description: 'Full platform owner permissions' },
    create: { code: 'SUPER_ADMIN', name: 'Super Admin / Wholesaler', description: 'Full platform owner permissions', isSystem: true },
  });

  await prisma.role.upsert({
    where: { code: 'STAFF' },
    update: { name: 'Wholesaler Staff', description: 'Delegated operations staff with explicit permissions' },
    create: { code: 'STAFF', name: 'Wholesaler Staff', description: 'Delegated operations staff with explicit permissions', isSystem: true },
  });

  await prisma.role.upsert({
    where: { code: 'RETAILER' },
    update: { name: 'Verified Retailer', description: 'Approved retail jewellery shop partner' },
    create: { code: 'RETAILER', name: 'Verified Retailer', description: 'Approved retail jewellery shop partner', isSystem: true },
  });

  // 2. Upsert Permissions and bind all to SUPER_ADMIN
  for (const perm of SYSTEM_PERMISSIONS) {
    const permission = await prisma.permission.upsert({
      where: { code: perm.code },
      update: { name: perm.name, description: perm.description },
      create: perm,
    });

    await prisma.rolePermission.upsert({
      where: {
        roleId_permissionId: {
          roleId: superAdminRole.id,
          permissionId: permission.id,
        },
      },
      update: {},
      create: {
        roleId: superAdminRole.id,
        permissionId: permission.id,
      },
    });
  }

  // 3. Upsert the 9 Jewellery Categories
  for (const cat of JEWELLERY_CATEGORIES) {
    await prisma.category.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name, description: cat.description, sortOrder: cat.sortOrder },
      create: cat,
    });
  }

  // 4. Upsert default Wholesaler Settings
  await prisma.wholesalerSetting.upsert({
    where: { id: 'default' },
    update: {},
    create: {
      id: 'default',
      businessName: 'GoldLink Fine Jewellery Wholesale',
      pendingOrderReminderHrs: 24,
      requireGstin: false,
    },
  });

  // 5. Optionally bootstrap initial Super Admin if env vars are supplied
  const seedAdminUid = process.env.SEED_ADMIN_FIREBASE_UID?.trim();
  const seedAdminEmail = process.env.SEED_ADMIN_EMAIL?.trim();
  const seedAdminPhone = process.env.SEED_ADMIN_PHONE?.trim();
  const seedAdminName = process.env.SEED_ADMIN_NAME?.trim() || 'Wholesaler Owner';

  if (seedAdminUid) {
    await prisma.user.upsert({
      where: { firebaseUid: seedAdminUid },
      update: {
        email: seedAdminEmail || undefined,
        phoneNumber: seedAdminPhone || undefined,
        displayName: seedAdminName,
        roleType: UserRoleType.SUPER_ADMIN,
        roleId: superAdminRole.id,
        isActive: true,
      },
      create: {
        firebaseUid: seedAdminUid,
        email: seedAdminEmail || null,
        phoneNumber: seedAdminPhone || null,
        displayName: seedAdminName,
        roleType: UserRoleType.SUPER_ADMIN,
        roleId: superAdminRole.id,
        isActive: true,
      },
    });
    console.log(`Bootstrapped Super Admin user (${seedAdminUid})`);
  }

  console.log('Seed completed successfully.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

