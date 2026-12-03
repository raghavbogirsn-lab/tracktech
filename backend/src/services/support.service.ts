import crypto from 'crypto';
import { prisma } from '../lib/prisma';

export const supportService = {
  async createTicket(input: {
    userId?: string;
    email: string;
    category: string;
    subject: string;
    description: string;
  }) {
    const ticketRef = `SUP-${Date.now().toString().slice(-5)}-${crypto.randomInt(100, 999)}`;
    return prisma.supportTicket.create({
      data: {
        ticketRef,
        userId: input.userId || null,
        email: input.email,
        category: input.category,
        subject: input.subject,
        description: input.description,
        status: 'OPEN',
      },
    });
  },

  async listMyTickets(userId: string) {
    return prisma.supportTicket.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  },
};
