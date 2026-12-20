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
import type { Question } from './question.model.js';
import type { QuestionOption } from './questionOption.model.js';

export class ExamAttemptAnswer extends Model<
  InferAttributes<ExamAttemptAnswer>,
  InferCreationAttributes<ExamAttemptAnswer>
> {
  declare id: CreationOptional<string>;
  declare attemptId: ForeignKey<ExamAttempt['id']>;
  declare questionId: ForeignKey<Question['id']>;
  declare selectedOptionId: CreationOptional<ForeignKey<QuestionOption['id']> | null>;
  declare isMarkedReview: CreationOptional<boolean>;
  declare answeredAt: CreationOptional<Date | null>;

  // Associations
  declare attempt?: NonAttribute<ExamAttempt>;
  declare question?: NonAttribute<Question>;
  declare selectedOption?: NonAttribute<QuestionOption>;
}

export function initExamAttemptAnswerModel(
  sequelize: Sequelize
): typeof ExamAttemptAnswer {
  ExamAttemptAnswer.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      attemptId: {
        type: DataTypes.UUID,
        allowNull: false,
        field: 'attempt_id',
        references: {
          model: 'exam_attempts',
          key: 'id',
        },
        onDelete: 'CASCADE',
      },
      questionId: {
        type: DataTypes.UUID,
        allowNull: false,
        field: 'question_id',
        references: {
          model: 'questions',
          key: 'id',
        },
        onDelete: 'RESTRICT',
      },
      selectedOptionId: {
        type: DataTypes.UUID,
        allowNull: true,
        defaultValue: null,
        field: 'selected_option_id',
        references: {
          model: 'question_options',
          key: 'id',
        },
        onDelete: 'SET NULL',
      },
      isMarkedReview: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
        field: 'is_marked_review',
      },
      answeredAt: {
        type: DataTypes.DATE,
        allowNull: true,
        defaultValue: null,
        field: 'answered_at',
      },
    },
    {
      sequelize,
      tableName: 'exam_attempt_answers',
      underscored: true,
      timestamps: false,
      indexes: [
        {
          name: 'uq_exam_attempt_answers_attempt_question',
          unique: true,
          fields: ['attempt_id', 'question_id'],
        },
      ],
    }
  );

  return ExamAttemptAnswer;
}
