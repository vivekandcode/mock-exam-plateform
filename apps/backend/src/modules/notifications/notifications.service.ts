import type {
  NotificationDto,
  NotificationType,
  NotificationsListResponseDto,
} from '@mock-exam/shared-types';
import { Notification, User } from '../../database/sequelize.js';
import { HttpError } from '../../utils/httpError.js';

export function mapNotification(notification: Notification): NotificationDto {
  return {
    id: notification.id,
    userId: notification.userId,
    type: notification.type,
    title: notification.title,
    message: notification.message,
    link: notification.link ?? null,
    isRead: notification.isRead,
    createdAt: notification.createdAt.toISOString(),
  };
}

export class NotificationsService {
  public async listForUser(
    userId: string,
    pageInput?: number,
    limitInput?: number
  ): Promise<NotificationsListResponseDto> {
    const page = Math.max(1, Math.floor(Number(pageInput) || 1));
    const limit = Math.min(50, Math.max(1, Math.floor(Number(limitInput) || 10)));
    const offset = (page - 1) * limit;

    const [{ count: total, rows }, unreadCount] = await Promise.all([
      Notification.findAndCountAll({
        where: { userId },
        order: [['created_at', 'DESC']],
        limit,
        offset,
      }),
      Notification.count({
        where: { userId, isRead: false },
      }),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / limit));

    return {
      items: rows.map(mapNotification),
      unreadCount,
      pagination: { page, limit, total, totalPages },
    };
  }

  public async markAsRead(id: string, userId: string): Promise<NotificationDto> {
    const notification = await Notification.findByPk(id);
    if (!notification) {
      throw new HttpError(404, 'Notification not found');
    }
    if (notification.userId !== userId) {
      throw new HttpError(403, 'Forbidden: cannot modify another user’s notification');
    }

    if (!notification.isRead) {
      await notification.update({ isRead: true });
    }

    return mapNotification(notification);
  }

  public async markAllAsRead(userId: string): Promise<void> {
    await Notification.update(
      { isRead: true },
      { where: { userId, isRead: false } }
    );
  }

  public async notifyUser(payload: {
    userId: string;
    type: NotificationType;
    title: string;
    message: string;
    link?: string | null;
  }): Promise<void> {
    try {
      await Notification.create({
        userId: payload.userId,
        type: payload.type,
        title: payload.title.slice(0, 200),
        message: payload.message,
        link: payload.link ?? null,
        isRead: false,
      });
    } catch (error) {
      console.error('Failed to create user notification:', error);
    }
  }

  public async notifyAllActiveUsers(payload: {
    type: NotificationType;
    title: string;
    message: string;
    link?: string | null;
  }): Promise<void> {
    try {
      const users = await User.findAll({
        where: { isActive: true },
        attributes: ['id'],
      });
      if (users.length === 0) return;

      const truncatedTitle = payload.title.slice(0, 200);
      await Notification.bulkCreate(
        users.map((user) => ({
          userId: user.id,
          type: payload.type,
          title: truncatedTitle,
          message: payload.message,
          link: payload.link ?? null,
          isRead: false,
        }))
      );
    } catch (error) {
      console.error('Failed to broadcast notifications:', error);
    }
  }
}

export const notificationsService = new NotificationsService();

