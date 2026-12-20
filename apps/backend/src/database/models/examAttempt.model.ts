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
import type { ExamAttemptAnswer } from './examAttemptAnswer.model.js';
import type { ExamPaper } from './examPaper.model.js';
import type { ExamResult } from './examResult.model.js';
import type { User } from './user.model.js';

export type AttemptStatus = 'IN_PROGRESS' | 'SUBMITTED' | 'EXPIRED';

export class ExamAttempt extends Model<
  InferAttributes<ExamAttempt>,
  InferCreationAttributes<ExamAttempt>
> {
  declare id: CreationOptional<string>;
  declare userId: ForeignKey<User['id']>;
  declare examPaperId: ForeignKey<ExamPaper['id']>;
  declare status: CreationOptional<AttemptStatus>;
  declare startedAt: CreationOptional<Date>;
  declare expiresAt: Date;
  declare submittedAt: CreationOptional<Date | null>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;

  // Associations
  declare user?: NonAttribute<User>;
  declare examPaper?: NonAttribute<ExamPaper>;
  declare answers?: NonAttribute<ExamAttemptAnswer[]>;
  declare result?: NonAttribute<ExamResult>;
}

export function initExamAttemptModel(sequelize: Sequelize): typeof ExamAttempt {
  ExamAttempt.init(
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
      examPaperId: {
        type: DataTypes.UUID,
        allowNull: false,
        field: 'exam_paper_id',
        references: {
          model: 'exam_papers',
          key: 'id',
        },
        onDelete: 'RESTRICT',
      },
      status: {
        type: DataTypes.ENUM('IN_PROGRESS', 'SUBMITTED', 'EXPIRED'),
        allowNull: false,
        defaultValue: 'IN_PROGRESS',
      },
      startedAt: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
        field: 'started_at',
      },
      expiresAt: {
        type: DataTypes.DATE,
        allowNull: false,
        field: 'expires_at',
      },
      submittedAt: {
        type: DataTypes.DATE,
        allowNull: true,
        defaultValue: null,
        field: 'submitted_at',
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
    },
    {
      sequelize,
      tableName: 'exam_attempts',
      underscored: true,
      timestamps: true,
      indexes: [
        {
          name: 'idx_exam_attempts_user_paper',
          fields: ['user_id', 'exam_paper_id'],
        },
      ],
    }
  );

  return ExamAttempt;
}
