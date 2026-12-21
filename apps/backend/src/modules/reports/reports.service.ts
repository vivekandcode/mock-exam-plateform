import { Op } from 'sequelize';
import type { FeedbackReportDto, PaginatedResponse } from '@mock-exam/shared-types';
import type {
  CreateFeedbackReportInput,
  UpdateFeedbackReportInput,
} from '@mock-exam/validations';
import { FeedbackReport, User } from '../../database/sequelize.js';
import { HttpError } from '../../utils/httpError.js';
import { notificationsService } from '../notifications/notifications.service.js';

const REPORT_INCLUDE = [
  {
    model: User,
    as: 'reporter',
    attributes: ['id', 'firstName', 'lastName', 'email'],
  },
  {
    model: User,
    as: 'responder',
    attributes: ['id', 'firstName', 'lastName'],
  },
];

const STATUS_LABELS: Record<string, string> = {
  NOT_REVIEWED: 'Not Reviewed',
  IN_PROGRESS: 'In Progress',
  CONSIDERED_FOR_FUTURE: 'Considered for Future',
  REJECTED: 'Rejected',
};

function mapReport(report: FeedbackReport): FeedbackReportDto {
  return {
    id: report.id,
    userId: report.userId,
    type: report.type,
    title: report.title,
    description: report.description,
    status: report.status,
    adminResponse: report.adminResponse ?? null,
    respondedBy: report.respondedBy ?? null,
    respondedAt: report.respondedAt ? report.respondedAt.toISOString() : null,
    createdAt: report.createdAt.toISOString(),
    updatedAt: report.updatedAt.toISOString(),
    reporter: report.reporter
      ? {
          id: report.reporter.id,
          firstName: report.reporter.firstName,
          lastName: report.reporter.lastName,
          email: report.reporter.email,
        }
      : undefined,
    responder: report.responder
      ? {
          id: report.responder.id,
          firstName: report.responder.firstName,
          lastName: report.responder.lastName,
        }
      : null,
  };
}

function normalizePagination(
  page?: number,
  limit?: number
): { page: number; limit: number; offset: number } {
  const safePage = Math.max(1, Math.floor(Number(page) || 1));
  const safeLimit = Math.min(100, Math.max(1, Math.floor(Number(limit) || 10)));
  return {
    page: safePage,
    limit: safeLimit,
    offset: (safePage - 1) * safeLimit,
  };
}

export class ReportsService {
  public async listMyReports(
    userId: string,
    filters: { type?: string; status?: string; search?: string; page?: number; limit?: number }
  ): Promise<PaginatedResponse<FeedbackReportDto>> {
    const { page, limit, offset } = normalizePagination(filters.page, filters.limit);

    const whereClause: Record<string | symbol, unknown> = { userId };

    if (filters.type && ['BUG', 'IMPROVEMENT'].includes(filters.type)) {
      whereClause.type = filters.type;
    }
    if (
      filters.status &&
      ['NOT_REVIEWED', 'IN_PROGRESS', 'CONSIDERED_FOR_FUTURE', 'REJECTED'].includes(
        filters.status
      )
    ) {
      whereClause.status = filters.status;
    }
    if (filters.search?.trim()) {
      const q = `%${filters.search.trim()}%`;
      whereClause[Op.or] = [{ title: { [Op.iLike]: q } }, { description: { [Op.iLike]: q } }];
    }

    const { count: total, rows } = await FeedbackReport.findAndCountAll({
      where: whereClause,
      include: REPORT_INCLUDE,
      order: [['created_at', 'DESC']],
      limit,
      offset,
    });

    return {
      items: rows.map(mapReport),
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    };
  }

  public async listAllReports(filters: {
    type?: string;
    status?: string;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResponse<FeedbackReportDto>> {
    const { page, limit, offset } = normalizePagination(filters.page, filters.limit);

    const whereClause: Record<string | symbol, unknown> = {};

    if (filters.type && ['BUG', 'IMPROVEMENT'].includes(filters.type)) {
      whereClause.type = filters.type;
    }
    if (
      filters.status &&
      ['NOT_REVIEWED', 'IN_PROGRESS', 'CONSIDERED_FOR_FUTURE', 'REJECTED'].includes(
        filters.status
      )
    ) {
      whereClause.status = filters.status;
    }
    if (filters.search?.trim()) {
      const q = `%${filters.search.trim()}%`;
      whereClause[Op.or] = [{ title: { [Op.iLike]: q } }, { description: { [Op.iLike]: q } }];
    }

    const { count: total, rows } = await FeedbackReport.findAndCountAll({
      where: whereClause,
      include: REPORT_INCLUDE,
      order: [['created_at', 'DESC']],
      limit,
      offset,
    });

    return {
      items: rows.map(mapReport),
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    };
  }

  public async createReport(
    input: CreateFeedbackReportInput,
    userId: string
  ): Promise<FeedbackReportDto> {
    const created = await FeedbackReport.create({
      userId,
      type: input.type,
      title: input.title.trim(),
      description: input.description.trim(),
      status: 'NOT_REVIEWED',
    });

    const full = await FeedbackReport.findByPk(created.id, { include: REPORT_INCLUDE });
    return mapReport(full!);
  }

  public async updateReport(
    id: string,
    input: UpdateFeedbackReportInput,
    adminUserId: string
  ): Promise<FeedbackReportDto> {
    const report = await FeedbackReport.findByPk(id, { include: REPORT_INCLUDE });
    if (!report) {
      throw new HttpError(404, 'Report not found');
    }

    const nextStatus = input.status ?? report.status;
    const nextResponse =
      input.adminResponse !== undefined
        ? input.adminResponse?.trim() || null
        : report.adminResponse;

    const changedStatus = input.status !== undefined && input.status !== report.status;
    const changedResponse =
      input.adminResponse !== undefined && nextResponse !== report.adminResponse;

    await report.update({
      status: nextStatus,
      adminResponse: nextResponse,
      respondedBy: adminUserId,
      respondedAt: new Date(),
    });

    if (changedStatus || changedResponse) {
      const statusText = STATUS_LABELS[nextStatus] ?? nextStatus;
      const msg = nextResponse
        ? `Status: ${statusText}. Admin response: ${nextResponse.slice(0, 140)}`
        : `Your report status has been updated to: ${statusText}.`;

      await notificationsService.notifyUser({
        userId: report.userId,
        type: 'SYSTEM',
        title: `Update on your report: ${report.title}`,
        message: msg,
        link: '/reports',
      });
    }

    const updated = await FeedbackReport.findByPk(id, { include: REPORT_INCLUDE });
    return mapReport(updated!);
  }
}

export const reportsService = new ReportsService();

