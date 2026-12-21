import { Op } from 'sequelize';
import type { AuthUser, DashboardSummaryDto } from '@mock-exam/shared-types';
import {
  ExamAttempt,
  ExamPaper,
  Notice,
  Notification,
  Question,
  User,
} from '../../database/sequelize.js';
import { mapNotice } from '../notices/notices.service.js';
import { mapNotification } from '../notifications/notifications.service.js';

export class DashboardService {
  public async getSummary(user: AuthUser): Promise<DashboardSummaryDto> {
    const isAdminOrRoot = user.role === 'ADMIN' || user.role === 'ROOT';

    const [
      availableExamsCount,
      myAttemptsCount,
      completedAttemptsCount,
      unreadNotificationsCount,
      notices,
      recentNotifications,
      adminCounts,
    ] = await Promise.all([
      ExamPaper.count({
        where: {
          [Op.or]: [
            { status: 'PUBLISHED' },
            { status: 'SELF_PUBLISHED', createdBy: user.id },
          ],
        },
      }),
      ExamAttempt.count({
        where: { userId: user.id },
      }),
      ExamAttempt.count({
        where: {
          userId: user.id,
          status: { [Op.in]: ['SUBMITTED', 'EXPIRED'] },
        },
      }),
      Notification.count({
        where: { userId: user.id, isRead: false },
      }),
      Notice.findAll({
        where: { isActive: true },
        order: [
          ['is_pinned', 'DESC'],
          ['created_at', 'DESC'],
        ],
        limit: 5,
      }),
      Notification.findAll({
        where: { userId: user.id },
        order: [['created_at', 'DESC']],
        limit: 5,
      }),
      isAdminOrRoot
        ? Promise.all([User.count(), ExamPaper.count(), Question.count()])
        : Promise.resolve(null),
    ]);

    return {
      availableExamsCount,
      myAttemptsCount,
      completedAttemptsCount,
      unreadNotificationsCount,
      ...(adminCounts
        ? {
            totalUsersCount: adminCounts[0],
            totalExamsCount: adminCounts[1],
            totalQuestionsCount: adminCounts[2],
          }
        : {}),
      notices: notices.map(mapNotice),
      recentNotifications: recentNotifications.map(mapNotification),
    };
  }
}

export const dashboardService = new DashboardService();

