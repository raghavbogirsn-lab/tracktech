import cron from 'node-cron';
import { prisma } from '../lib/prisma';
import { dispatchNotification } from '../integrations/notification.adapter';
import { logger } from '../lib/logger';

export async function processDueReminders() {
  const now = new Date();
  const due = await prisma.reminderSchedule.findMany({
    where: {
      status: 'PENDING',
      scheduledTriggerAt: { lte: now },
    },
    include: {
      journey: {
        include: {
          train: true,
          boardingStation: true,
        },
      },
      user: {
        include: {
          notificationPref: true,
        },
      },
    },
    take: 50,
  });

  let processed = 0;

  for (const rem of due) {
    try {
      if (rem.journey.status === 'CANCELLED' || rem.journey.status === 'COMPLETED') {
        await prisma.reminderSchedule.update({
          where: { id: rem.id },
          data: { status: 'CANCELLED' },
        });
        continue;
      }

      const pref = rem.user.notificationPref;
      if (pref && !pref.boardingReminder) {
        await prisma.reminderSchedule.update({
          where: { id: rem.id },
          data: { status: 'CANCELLED' },
        });
        continue;
      }

      const channels: Array<'IN_APP' | 'WEB_PUSH' | 'EMAIL' | 'SMS'> = ['IN_APP'];
      if (pref?.enableWebPush) channels.push('WEB_PUSH');
      if (pref?.enableEmail) channels.push('EMAIL');
      if (pref?.enableSms) channels.push('SMS');

      await dispatchNotification({
        userId: rem.userId,
        journeyId: rem.journeyId,
        type: 'REMINDER',
        title: `${rem.offsetMinutes}m Boarding Reminder: ${rem.journey.train.trainNumber}`,
        message: `${rem.journey.train.name} departs ${rem.journey.boardingStation.name} (${rem.journey.boardingStation.code}) at ${rem.journey.scheduledDeparture}. Platform: ${rem.journey.platformNumber || 'Check station display'}${rem.journey.coachNumber ? `, Coach: ${rem.journey.coachNumber}` : ''}.`,
        channels,
        dedupeKey: `rem-${rem.id}`,
      });

      await prisma.reminderSchedule.update({
        where: { id: rem.id },
        data: { status: 'TRIGGERED', triggeredAt: new Date() },
      });
      processed++;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown reminder error';
      await prisma.reminderSchedule.update({
        where: { id: rem.id },
        data: {
          retryCount: { increment: 1 },
          lastError: msg,
          status: rem.retryCount >= 2 ? 'FAILED' : 'PENDING',
        },
      });
    }
  }

  return { checked: due.length, processed };
}

let scheduledTask: cron.ScheduledTask | null = null;

export function startReminderWorker() {
  if (scheduledTask) return scheduledTask;
  scheduledTask = cron.schedule('* * * * *', async () => {
    try {
      await processDueReminders();
    } catch (err) {
      logger.error('Reminder worker tick failed', {
        error: err instanceof Error ? err.message : 'Unknown error',
      });
    }
  });
  return scheduledTask;
}

export function stopReminderWorker() {
  if (scheduledTask) {
    scheduledTask.stop();
    scheduledTask = null;
  }
}
