import { integrationAvailability } from '../config/env';
import { prisma } from '../lib/prisma';
import { realtimeHub } from '../services/realtime.hub';

export interface NotificationDispatchInput {
  userId?: string | null;
  journeyId?: string | null;
  type: 'REMINDER' | 'PLATFORM_CHANGE' | 'DELAY_ALERT' | 'CANCELLATION' | 'BOOKING' | 'FOOD_ORDER' | 'ANNOUNCEMENT';
  title: string;
  message: string;
  channels?: Array<'IN_APP' | 'WEB_PUSH' | 'EMAIL' | 'SMS'>;
  dedupeKey?: string;
}

export async function dispatchNotification(input: NotificationDispatchInput) {
  if (input.dedupeKey) {
    const existing = await prisma.notification.findUnique({ where: { dedupeKey: input.dedupeKey } });
    if (existing) {
      return existing;
    }
  }

  const channels = input.channels && input.channels.length > 0 ? input.channels : ['IN_APP'];
  let createdRecord = null;

  for (const channel of channels) {
    let deliveryStatus = 'SENT';
    if (channel === 'WEB_PUSH' && !integrationAvailability.pushNotifications) {
      deliveryStatus = 'SIMULATED_LOCAL';
    } else if (channel === 'EMAIL' && !integrationAvailability.email) {
      deliveryStatus = 'SIMULATED_LOCAL';
    } else if (channel === 'SMS' && !integrationAvailability.sms) {
      deliveryStatus = 'PENDING_PROVIDER';
    }

    const dedupeKey = input.dedupeKey ? `${input.dedupeKey}:${channel}` : undefined;
    if (dedupeKey) {
      const exists = await prisma.notification.findUnique({ where: { dedupeKey } });
      if (exists) continue;
    }

    const record = await prisma.notification.create({
      data: {
        userId: input.userId ?? null,
        journeyId: input.journeyId ?? null,
        type: input.type,
        title: input.title,
        message: input.message,
        channel,
        deliveryStatus,
        dedupeKey,
        sentAt: new Date(),
      },
    });

    if (channel === 'IN_APP') {
      createdRecord = record;
      if (input.userId) {
        realtimeHub.pushUserNotification(input.userId, record);
      }
    }
  }

  return createdRecord;
}
