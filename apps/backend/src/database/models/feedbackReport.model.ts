import {
  DataTypes,
  Model,
  type CreationOptional,
  type ForeignKey,
  type InferAttributes,
  type InferCreationAttributes,
  type NonAttribute,
  type Sequelize,
} from 'sequelize';
import type { User } from './user.model.js';

export type FeedbackReportType = 'BUG' | 'IMPROVEMENT';
export type FeedbackReportStatus =
  | 'NOT_REVIEWED'
  | 'IN_PROGRESS'
  | 'CONSIDERED_FOR_FUTURE'
  | 'REJECTED';

export class FeedbackReport extends Model<
  InferAttributes<FeedbackReport>,
  InferCreationAttributes<FeedbackReport>
> {
  declare id: CreationOptional<string>;
  declare userId: ForeignKey<User['id']>;
  declare type: FeedbackReportType;
  declare title: string;
  declare description: string;
  declare status: CreationOptional<FeedbackReportStatus>;
  declare adminResponse: CreationOptional<string | null>;
  declare respondedBy: CreationOptional<ForeignKey<User['id']> | null>;
  declare respondedAt: CreationOptional<Date | null>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
  declare deletedAt: CreationOptional<Date | null>;

  // Associations
  declare reporter?: NonAttribute<User>;
  declare responder?: NonAttribute<User>;
}

export function initFeedbackReportModel(sequelize: Sequelize): typeof FeedbackReport {
  FeedbackReport.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      userId: {
        type: DataTypes.UUID,
        allowNull: false,
        field: 'user_id',
        references: {
          model: 'users',
          key: 'id',
        },
        onDelete: 'CASCADE',
      },
      type: {
        type: DataTypes.ENUM('BUG', 'IMPROVEMENT'),
        allowNull: false,
      },
      title: {
        type: DataTypes.STRING(200),
        allowNull: false,
      },
      description: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
      status: {
        type: DataTypes.ENUM('NOT_REVIEWED', 'IN_PROGRESS', 'CONSIDERED_FOR_FUTURE', 'REJECTED'),
        allowNull: false,
        defaultValue: 'NOT_REVIEWED',
      },
      adminResponse: {
        type: DataTypes.TEXT,
        allowNull: true,
        defaultValue: null,
        field: 'admin_response',
      },
      respondedBy: {
        type: DataTypes.UUID,
        allowNull: true,
        defaultValue: null,
        field: 'responded_by',
        references: {
          model: 'users',
          key: 'id',
        },
        onDelete: 'SET NULL',
      },
      respondedAt: {
        type: DataTypes.DATE,
        allowNull: true,
        defaultValue: null,
        field: 'responded_at',
      },
      createdAt: {
        type: DataTypes.DATE,
        allowNull: false,
        field: 'created_at',
      },
      updatedAt: {
        type: DataTypes.DATE,
        allowNull: false,
        field: 'updated_at',
      },
      deletedAt: {
        type: DataTypes.DATE,
        allowNull: true,
        field: 'deleted_at',
      },
    },
    {
      sequelize,
      tableName: 'feedback_reports',
      underscored: true,
      timestamps: true,
      paranoid: true,
    }
  );

  return FeedbackReport;
}

