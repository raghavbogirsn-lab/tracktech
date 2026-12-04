import crypto from 'crypto';
import { integrationAvailability } from '../config/env';
import { BadRequestError, ForbiddenError, NotFoundError } from '../lib/errors';
import { prisma } from '../lib/prisma';
import { isSupabaseRestCatalogActive, supabaseCatalog } from '../lib/supabase-catalog';
import { dispatchNotification } from '../integrations/notification.adapter';

export const foodService = {
  async listPartners(stationCode?: string, search?: string) {
    const partners = isSupabaseRestCatalogActive()
      ? await supabaseCatalog.getFoodPartners(stationCode, search)
      : await prisma.foodPartner.findMany({
          where: {
            isActive: true,
            ...(stationCode ? { station: { code: stationCode.toUpperCase() } } : {}),
          },
          include: {
            station: true,
            menuItems: {
              where: {
                isAvailable: true,
                ...(search ? { itemName: { contains: search } } : {}),
              },
            },
          },
        });

    return {
      mode: integrationAvailability.eCatering ? 'LIVE_PARTNER' : 'INTEGRATION_READY_DEMO',
      disclaimer: integrationAvailability.eCatering
        ? 'Live IRCTC eCatering partner catalog.'
        : 'Demo partner catalog (ECATERING_API_KEY not configured). Orders placed here run in demonstration mode.',
      partners,
    };
  },

  async placeOrder(
    userId: string,
    input: {
      partnerId: string;
      trainNumber: string;
      coachNumber: string;
      seatNumber: string;
      deliveryStationCode: string;
      notes?: string;
      items: Array<{ menuItemId: string; quantity: number }>;
    }
  ) {
    const partner = await prisma.foodPartner.findUnique({
      where: { id: input.partnerId },
      include: { menuItems: true, station: true },
    });
    if (!partner || !partner.isActive) {
      throw new NotFoundError('Food partner not found or unavailable');
    }

    let totalAmount = 0;
    const orderItemsData: Array<{ menuItemId: string; quantity: number; unitPrice: number }> = [];

    for (const reqItem of input.items) {
      const menu = partner.menuItems.find((m) => m.id === reqItem.menuItemId && m.isAvailable);
      if (!menu) {
        throw new BadRequestError(`Menu item '${reqItem.menuItemId}' is unavailable`, 'MENU_ITEM_UNAVAILABLE');
      }
      totalAmount += menu.price * reqItem.quantity;
      orderItemsData.push({
        menuItemId: menu.id,
        quantity: reqItem.quantity,
        unitPrice: menu.price,
      });
    }

    if (totalAmount < partner.minOrderAmount) {
      throw new BadRequestError(`Minimum order amount for ${partner.name} is ₹${partner.minOrderAmount}`, 'MIN_ORDER_NOT_MET');
    }

    const orderReference = `FD-${Date.now().toString().slice(-6)}-${crypto.randomInt(10, 99)}`;
    const order = await prisma.foodOrder.create({
      data: {
        orderReference,
        userId,
        partnerId: partner.id,
        trainNumber: input.trainNumber,
        coachNumber: input.coachNumber,
        seatNumber: input.seatNumber,
        deliveryStationCode: input.deliveryStationCode.toUpperCase(),
        totalAmount,
        status: 'PLACED',
        isDemoOrder: !integrationAvailability.eCatering,
        notes: input.notes,
        items: { create: orderItemsData },
      },
      include: {
        partner: { include: { station: true } },
        items: { include: { menuItem: true } },
      },
    });

    await dispatchNotification({
      userId,
      type: 'FOOD_ORDER',
      title: `Food Order Placed (${orderReference})`,
      message: `${partner.name} order of ₹${totalAmount} for Train ${input.trainNumber}, Coach ${input.coachNumber} at ${input.deliveryStationCode.toUpperCase()}.`,
      dedupeKey: `food-order-${order.id}`,
    });

    return order;
  },

  async listMyOrders(userId: string) {
    return prisma.foodOrder.findMany({
      where: { userId },
      include: {
        partner: { include: { station: true } },
        items: { include: { menuItem: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  },

  async advanceDemoOrderStatus(userId: string, orderId: string, nextStatus: string) {
    const allowed = ['PLACED', 'CONFIRMED', 'PREPARING', 'DISPATCHED', 'DELIVERED', 'CANCELLED'];
    if (!allowed.includes(nextStatus)) throw new BadRequestError('Invalid order status');
    const order = await prisma.foodOrder.findUnique({ where: { id: orderId } });
    if (!order) throw new NotFoundError('Food order not found');
    if (order.userId !== userId) throw new ForbiddenError();

    return prisma.foodOrder.update({
      where: { id: orderId },
      data: { status: nextStatus },
      include: { partner: true, items: { include: { menuItem: true } } },
    });
  },
};
