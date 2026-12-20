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
import type { ExamAttempt } from './examAttempt.model.js';
import type { ExamPaper } from './examPaper.model.js';
import type { User } from './user.model.js';

export class ExamResult extends Model<
  InferAttributes<ExamResult>,
  InferCreationAttributes<ExamResult>
> {
  declare id: CreationOptional<string>;
  declare attemptId: ForeignKey<ExamAttempt['id']>;
  declare userId: ForeignKey<User['id']>;
  declare examPaperId: ForeignKey<ExamPaper['id']>;
  declare totalQuestions: number;
  declare attemptedCount: number;
  declare correctCount: number;
  declare wrongCount: number;
  declare unansweredCount: number;
  declare marksObtained: string;
  declare totalMarks: string;
  declare percentage: string;
  declare isPassed: boolean;
  declare evaluatedAt: CreationOptional<Date>;

  // Associations
  declare attempt?: NonAttribute<ExamAttempt>;
  declare user?: NonAttribute<User>;
  declare examPaper?: NonAttribute<ExamPaper>;
}

export function initExamResultModel(sequelize: Sequelize): typeof ExamResult {
  ExamResult.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      attemptId: {
        type: DataTypes.UUID,
        allowNull: false,
        unique: true,
        field: 'attempt_id',
        references: {
          model: 'exam_attempts',
          key: 'id',
        },
        onDelete: 'CASCADE',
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
      totalQuestions: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'total_questions',
      },
      attemptedCount: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'attempted_count',
      },
      correctCount: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'correct_count',
      },
      wrongCount: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'wrong_count',
      },
      unansweredCount: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'unanswered_count',
      },
      marksObtained: {
        type: DataTypes.DECIMAL(8, 2),
        allowNull: false,
        field: 'marks_obtained',
      },
      totalMarks: {
        type: DataTypes.DECIMAL(8, 2),
        allowNull: false,
        field: 'total_marks',
      },
      percentage: {
        type: DataTypes.DECIMAL(5, 2),
        allowNull: false,
      },
      isPassed: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        field: 'is_passed',
      },
      evaluatedAt: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
        field: 'evaluated_at',
      },
    },
    {
      sequelize,
      tableName: 'exam_results',
      underscored: true,
      timestamps: false,
      indexes: [
        {
          name: 'idx_exam_results_user_id',
          fields: ['user_id'],
        },
        {
          name: 'idx_exam_results_exam_paper_id',
          fields: ['exam_paper_id'],
        },
      ],
    }
  );

  return ExamResult;
}
