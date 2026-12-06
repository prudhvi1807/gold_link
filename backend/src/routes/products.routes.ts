import { Router } from 'express';
import multer from 'multer';
import QRCode from 'qrcode';
import { GoldPurity, Prisma, PrismaClient, ProductAvailability, UserRoleType } from '@prisma/client';
import { z } from 'zod';
import {
  createAuthenticateMiddleware,
  requireCatalogueAccess,
  requirePermission,
  TokenVerifier,
} from '../middleware/auth.middleware';
import { AuditService } from '../services/audit.service';
import { storageService } from '../services/storage.service';
import { AppError } from '../utils/errors';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

const productCreateSchema = z.object({
  productCode: z.string().trim().min(2).max(60),
  name: z.string().trim().min(2).max(180),
  categoryId: z.string().uuid(),
  purity: z.nativeEnum(GoldPurity),
  grossWeightGrams: z.coerce.number().positive(),
  netWeightGrams: z.coerce.number().positive(),
  stoneWeightGrams: z.coerce.number().min(0).default(0),
  makingCharges: z.coerce.number().min(0),
  price: z.coerce.number().positive(),
  availability: z.nativeEnum(ProductAvailability).default(ProductAvailability.IN_STOCK),
  stockQuantity: z.coerce.number().int().min(0).default(1),
  description: z.string().trim().min(3).max(3000),
});

const productUpdateSchema = productCreateSchema.partial();

function redactPricingIfDisallowed<T extends { price: unknown; makingCharges: unknown }>(
  product: T,
  canViewPrices: boolean
): T {
  if (canViewPrices) {
    return product;
  }
  return {
    ...product,
    price: null,
    makingCharges: null,
  };
}

export function createProductsRouter(db: PrismaClient, tokenVerifier?: TokenVerifier): Router {
  const router = Router();
  const authenticate = createAuthenticateMiddleware(db, tokenVerifier);
  const audit = new AuditService(db);

  router.use(authenticate);

  router.get('/categories', requireCatalogueAccess, async (_req, res, next) => {
    try {
      const categories = await db.category.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: 'asc' },
      });
      res.json({ categories });
    } catch (error) {
      next(error);
    }
  });

  router.get('/', requireCatalogueAccess, async (req, res, next) => {
    try {
      const search = typeof req.query.search === 'string' ? req.query.search.trim() : undefined;
      const categoryId = typeof req.query.categoryId === 'string' ? req.query.categoryId : undefined;
      const categorySlug = typeof req.query.category === 'string' ? req.query.category : undefined;
      const purity = typeof req.query.purity === 'string' ? req.query.purity.toUpperCase() : undefined;
      const availability =
        typeof req.query.availability === 'string' ? req.query.availability.toUpperCase() : undefined;
      const includeInactive =
        req.query.includeInactive === 'true' && req.authUser!.roleType !== UserRoleType.RETAILER;

      const where: Prisma.ProductWhereInput = {};
      if (!includeInactive) {
        where.isActive = true;
      }
      if (categoryId) {
        where.categoryId = categoryId;
      }
      if (categorySlug) {
        where.category = { slug: categorySlug };
      }
      if (purity && Object.values(GoldPurity).includes(purity as GoldPurity)) {
        where.purity = purity as GoldPurity;
      }
      if (availability && Object.values(ProductAvailability).includes(availability as ProductAvailability)) {
        where.availability = availability as ProductAvailability;
      }
      if (search) {
        where.OR = [
          { productCode: { contains: search, mode: 'insensitive' } },
          { name: { contains: search, mode: 'insensitive' } },
          { description: { contains: search, mode: 'insensitive' } },
        ];
      }

      const products = await db.product.findMany({
        where,
        include: {
          category: true,
          images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }] },
        },
        orderBy: { createdAt: 'desc' },
      });

      const canViewPrices =
        req.authUser!.roleType !== UserRoleType.RETAILER || Boolean(req.authUser!.retailer?.canViewPrices);

      res.json({
        products: products.map((p) => redactPricingIfDisallowed(p, canViewPrices)),
      });
    } catch (error) {
      next(error);
    }
  });

  router.get('/:idOrCode', requireCatalogueAccess, async (req, res, next) => {
    try {
      const idOrCode = String(req.params.idOrCode);
      const product = await db.product.findFirst({
        where: {
          OR: [{ id: idOrCode }, { productCode: idOrCode }],
        },
        include: {
          category: true,
          images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }] },
        },
      });

      if (!product || (!product.isActive && req.authUser!.roleType === UserRoleType.RETAILER)) {
        throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Jewellery product not found');
      }

      const canViewPrices =
        req.authUser!.roleType !== UserRoleType.RETAILER || Boolean(req.authUser!.retailer?.canViewPrices);

      const qrPayload = product.qrPayload || `GOLDLINK:PRODUCT:${product.productCode}`;
      const qrCodeDataUrl = await QRCode.toDataURL(qrPayload, {
        margin: 1,
        width: 240,
        color: { dark: '#111111', light: '#FAF7F0' },
      });

      res.json({
        product: redactPricingIfDisallowed(product, canViewPrices),
        qrCodeDataUrl,
      });
    } catch (error) {
      next(error);
    }
  });

  router.post('/', requirePermission('manage_products'), async (req, res, next) => {
    try {
      const data = productCreateSchema.parse(req.body);
      if (data.netWeightGrams > data.grossWeightGrams) {
        throw new AppError(
          400,
          'INVALID_WEIGHT',
          'Net gold weight cannot exceed gross weight'
        );
      }

      const qrPayload = `GOLDLINK:PRODUCT:${data.productCode.toUpperCase()}`;

      const product = await db.product.create({
        data: {
          productCode: data.productCode.toUpperCase(),
          name: data.name,
          categoryId: data.categoryId,
          purity: data.purity,
          grossWeightGrams: data.grossWeightGrams,
          netWeightGrams: data.netWeightGrams,
          stoneWeightGrams: data.stoneWeightGrams,
          makingCharges: data.makingCharges,
          price: data.price,
          availability: data.availability,
          stockQuantity: data.stockQuantity,
          description: data.description,
          qrPayload,
          createdByUserId: req.authUser!.userId,
        },
        include: { category: true, images: true },
      });

      await audit.log({
        actorUserId: req.authUser!.userId,
        actorRole: req.authUser!.roleType,
        action: 'PRODUCT_CREATED',
        entityType: 'Product',
        entityId: product.id,
        details: { productCode: product.productCode, name: product.name, price: data.price },
        ipAddress: req.ip,
      });

      res.status(201).json({ product });
    } catch (error) {
      next(error);
    }
  });

  router.patch('/:id', requirePermission('manage_products'), async (req, res, next) => {
    try {
      const id = String(req.params.id);
      const existing = await db.product.findUnique({ where: { id } });
      if (!existing) {
        throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found');
      }

      const data = productUpdateSchema.parse(req.body);
      const nextGross = data.grossWeightGrams ?? Number(existing.grossWeightGrams);
      const nextNet = data.netWeightGrams ?? Number(existing.netWeightGrams);
      if (nextNet > nextGross) {
        throw new AppError(400, 'INVALID_WEIGHT', 'Net gold weight cannot exceed gross weight');
      }

      const updated = await db.product.update({
        where: { id },
        data: {
          ...(data.productCode ? { productCode: data.productCode.toUpperCase(), qrPayload: `GOLDLINK:PRODUCT:${data.productCode.toUpperCase()}` } : {}),
          ...(data.name !== undefined ? { name: data.name } : {}),
          ...(data.categoryId !== undefined ? { categoryId: data.categoryId } : {}),
          ...(data.purity !== undefined ? { purity: data.purity } : {}),
          ...(data.grossWeightGrams !== undefined ? { grossWeightGrams: data.grossWeightGrams } : {}),
          ...(data.netWeightGrams !== undefined ? { netWeightGrams: data.netWeightGrams } : {}),
          ...(data.stoneWeightGrams !== undefined ? { stoneWeightGrams: data.stoneWeightGrams } : {}),
          ...(data.makingCharges !== undefined ? { makingCharges: data.makingCharges } : {}),
          ...(data.price !== undefined ? { price: data.price } : {}),
          ...(data.availability !== undefined ? { availability: data.availability } : {}),
          ...(data.stockQuantity !== undefined ? { stockQuantity: data.stockQuantity } : {}),
          ...(data.description !== undefined ? { description: data.description } : {}),
        },
        include: { category: true, images: { orderBy: { sortOrder: 'asc' } } },
      });

      await audit.log({
        actorUserId: req.authUser!.userId,
        actorRole: req.authUser!.roleType,
        action: 'PRODUCT_UPDATED',
        entityType: 'Product',
        entityId: updated.id,
        details: {
          productCode: updated.productCode,
          previousPrice: Number(existing.price),
          newPrice: Number(updated.price),
          changes: data,
        },
        ipAddress: req.ip,
      });

      res.json({ product: updated });
    } catch (error) {
      next(error);
    }
  });

  router.delete('/:id', requirePermission('manage_products'), async (req, res, next) => {
    try {
      const id = String(req.params.id);
      const existing = await db.product.findUnique({
        where: { id },
        include: { _count: { select: { orderItems: true } } },
      });
      if (!existing) {
        throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found');
      }

      if (existing._count.orderItems > 0) {
        await db.product.update({
          where: { id },
          data: { isActive: false },
        });
      } else {
        await db.product.delete({ where: { id } });
      }

      await audit.log({
        actorUserId: req.authUser!.userId,
        actorRole: req.authUser!.roleType,
        action: 'PRODUCT_DELETED',
        entityType: 'Product',
        entityId: id,
        details: { productCode: existing.productCode, softDeleted: existing._count.orderItems > 0 },
        ipAddress: req.ip,
      });

      res.json({ deleted: true });
    } catch (error) {
      next(error);
    }
  });

  router.post(
    '/:id/images',
    requirePermission('manage_products'),
    upload.array('images', 8),
    async (req, res, next) => {
      try {
        const id = String(req.params.id);
        const product = await db.product.findUnique({
          where: { id },
          include: { images: true },
        });
        if (!product) {
          throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found');
        }

        const files = (req.files as Express.Multer.File[]) ?? [];
        if (files.length === 0) {
          throw new AppError(400, 'FILES_REQUIRED', 'Please upload at least one product photograph');
        }

        const baseOrder = product.images.length;
        const createdImages = [];

        for (let idx = 0; idx < files.length; idx++) {
          const uploaded = await storageService.uploadFile(files[idx], `products/${product.id}`, 'image');
          const img = await db.productImage.create({
            data: {
              productId: product.id,
              url: uploaded.url,
              storagePath: uploaded.storagePath,
              altText: `${product.name} - View ${baseOrder + idx + 1}`,
              isPrimary: baseOrder === 0 && idx === 0,
              sortOrder: baseOrder + idx,
            },
          });
          createdImages.push(img);
        }

        await audit.log({
          actorUserId: req.authUser!.userId,
          actorRole: req.authUser!.roleType,
          action: 'PRODUCT_IMAGES_UPLOADED',
          entityType: 'Product',
          entityId: product.id,
          details: { count: createdImages.length },
          ipAddress: req.ip,
        });

        res.status(201).json({ images: createdImages });
      } catch (error) {
        next(error);
      }
    }
  );

  router.delete('/:id/images/:imageId', requirePermission('manage_products'), async (req, res, next) => {
    try {
      const id = String(req.params.id);
      const imageId = String(req.params.imageId);
      const img = await db.productImage.findFirst({
        where: { id: imageId, productId: id },
      });
      if (!img) {
        throw new AppError(404, 'IMAGE_NOT_FOUND', 'Product image not found');
      }
      await db.productImage.delete({ where: { id: imageId } });
      res.json({ deleted: true });
    } catch (error) {
      next(error);
    }
  });

  return router;
}

