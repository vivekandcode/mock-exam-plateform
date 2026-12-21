import { Op } from 'sequelize';
import type { NoticeDto, PaginatedResponse } from '@mock-exam/shared-types';
import type { CreateNoticeInput, UpdateNoticeInput } from '@mock-exam/validations';
import { Notice } from '../../database/sequelize.js';
import { HttpError } from '../../utils/httpError.js';
import { notificationsService } from '../notifications/notifications.service.js';

export function mapNotice(notice: Notice): NoticeDto {
  return {
    id: notice.id,
    title: notice.title,
    content: notice.content,
    isActive: notice.isActive,
    isPinned: notice.isPinned,
    createdBy: notice.createdBy ?? null,
    createdAt: notice.createdAt.toISOString(),
    updatedAt: notice.updatedAt.toISOString(),
  };
}

export class NoticesService {
  public async listActive(limitInput = 10): Promise<NoticeDto[]> {
    const limit = Math.min(50, Math.max(1, Math.floor(Number(limitInput) || 10)));
    const notices = await Notice.findAll({
      where: { isActive: true },
      order: [
        ['is_pinned', 'DESC'],
        ['created_at', 'DESC'],
      ],
      limit,
    });
    return notices.map(mapNotice);
  }

  public async listAll(filters: {
    search?: string;
    isActive?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResponse<NoticeDto>> {
    const page = Math.max(1, Math.floor(Number(filters.page) || 1));
    const limit = Math.min(100, Math.max(1, Math.floor(Number(filters.limit) || 10)));
    const offset = (page - 1) * limit;

    const whereClause: Record<string | symbol, unknown> = {};

    if (filters.isActive === 'true') whereClause.isActive = true;
    else if (filters.isActive === 'false') whereClause.isActive = false;

    if (filters.search?.trim()) {
      const q = `%${filters.search.trim()}%`;
      whereClause[Op.or] = [
        { title: { [Op.iLike]: q } },
        { content: { [Op.iLike]: q } },
      ];
    }

    const { count: total, rows } = await Notice.findAndCountAll({
      where: whereClause,
      order: [
        ['is_pinned', 'DESC'],
        ['created_at', 'DESC'],
      ],
      limit,
      offset,
    });

    const totalPages = Math.max(1, Math.ceil(total / limit));

    return {
      items: rows.map(mapNotice),
      pagination: { page, limit, total, totalPages },
    };
  }

  public async createNotice(input: CreateNoticeInput, userId: string): Promise<NoticeDto> {
    const notice = await Notice.create({
      title: input.title.trim(),
      content: input.content.trim(),
      isActive: input.isActive,
      isPinned: input.isPinned,
      createdBy: userId,
    });

    if (input.isActive && input.notifyUsers !== false) {
      await notificationsService.notifyAllActiveUsers({
        type: 'NOTICE',
        title: `New Notice: ${notice.title}`,
        message: notice.content.slice(0, 180),
        link: '/dashboard',
      });
    }

    return mapNotice(notice);
  }

  public async updateNotice(id: string, input: UpdateNoticeInput): Promise<NoticeDto> {
    const notice = await Notice.findByPk(id);
    if (!notice) {
      throw new HttpError(404, 'Notice not found');
    }

    await notice.update({
      title: input.title !== undefined ? input.title.trim() : notice.title,
      content: input.content !== undefined ? input.content.trim() : notice.content,
      isActive: input.isActive ?? notice.isActive,
      isPinned: input.isPinned ?? notice.isPinned,
    });

    return mapNotice(notice);
  }

  public async deleteNotice(id: string): Promise<void> {
    const notice = await Notice.findByPk(id);
    if (!notice) {
      throw new HttpError(404, 'Notice not found');
    }
    await notice.destroy();
  }
}

export const noticesService = new NoticesService();

