import {
  DataTypes,
  Model,
  type CreationOptional,
  type ForeignKey,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import type { ExamPaper } from './examPaper.model.js';
import type { Question } from './question.model.js';

export class ExamPaperQuestion extends Model<
  InferAttributes<ExamPaperQuestion>,
  InferCreationAttributes<ExamPaperQuestion>
> {
  declare examPaperId: ForeignKey<ExamPaper['id']>;
  declare questionId: ForeignKey<Question['id']>;
  declare displayOrder: number;
  declare marks: CreationOptional<string | null>;
  declare negativeMarks: CreationOptional<string | null>;
}

export function initExamPaperQuestionModel(
  sequelize: Sequelize
): typeof ExamPaperQuestion {
  ExamPaperQuestion.init(
    {
      examPaperId: {
        type: DataTypes.UUID,
        allowNull: false,
        primaryKey: true,
        field: 'exam_paper_id',
        references: {
          model: 'exam_papers',
          key: 'id',
        },
        onDelete: 'CASCADE',
      },
      questionId: {
        type: DataTypes.UUID,
        allowNull: false,
        primaryKey: true,
        field: 'question_id',
        references: {
          model: 'questions',
          key: 'id',
        },
        onDelete: 'RESTRICT',
      },
      displayOrder: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'display_order',
      },
      marks: {
        type: DataTypes.DECIMAL(6, 2),
        allowNull: true,
        defaultValue: null,
      },
      negativeMarks: {
        type: DataTypes.DECIMAL(6, 2),
        allowNull: true,
        defaultValue: null,
        field: 'negative_marks',
      },
    },
    {
      sequelize,
      tableName: 'exam_paper_questions',
      underscored: true,
      timestamps: false,
      indexes: [
        {
          name: 'uq_exam_paper_questions_paper_order',
          unique: true,
          fields: ['exam_paper_id', 'display_order'],
        },
      ],
    }
  );

  return ExamPaperQuestion;
}
