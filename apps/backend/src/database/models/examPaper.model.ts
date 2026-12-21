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
import type { ExamPaperTranslation } from './examPaperTranslation.model.js';
import type { Question } from './question.model.js';
import type { User } from './user.model.js';

export type ExamStatus = 'DRAFT' | 'SELF_PUBLISHED' | 'PUBLISHED' | 'ARCHIVED';

export class ExamPaper extends Model<
  InferAttributes<ExamPaper>,
  InferCreationAttributes<ExamPaper>
> {
  declare id: CreationOptional<string>;
  declare slug: string;
  declare durationMinutes: number;
  declare totalMarks: CreationOptional<string>;
  declare passingMarks: CreationOptional<string>;
  declare marksPerQuestion: CreationOptional<string>;
  declare negativeMarking: CreationOptional<boolean>;
  declare negativeMarks: CreationOptional<string>;
  declare status: CreationOptional<ExamStatus>;
  declare publishedAt: CreationOptional<Date | null>;
  declare createdBy: CreationOptional<ForeignKey<User['id']> | null>;
  declare updatedBy: CreationOptional<ForeignKey<User['id']> | null>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
  declare deletedAt: CreationOptional<Date | null>;

  // Associations
  declare translations?: NonAttribute<ExamPaperTranslation[]>;
  declare questions?: NonAttribute<Question[]>;
}

export function initExamPaperModel(sequelize: Sequelize): typeof ExamPaper {
  ExamPaper.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      slug: {
        type: DataTypes.STRING(150),
        allowNull: false,
        unique: true,
      },
      durationMinutes: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'duration_minutes',
        validate: {
          min: 1,
        },
      },
      totalMarks: {
        type: DataTypes.DECIMAL(8, 2),
        allowNull: false,
        defaultValue: 0,
        field: 'total_marks',
      },
      passingMarks: {
        type: DataTypes.DECIMAL(8, 2),
        allowNull: false,
        defaultValue: 0,
        field: 'passing_marks',
      },
      marksPerQuestion: {
        type: DataTypes.DECIMAL(6, 2),
        allowNull: false,
        defaultValue: 1,
        field: 'marks_per_question',
      },
      negativeMarking: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
        field: 'negative_marking',
      },
      negativeMarks: {
        type: DataTypes.DECIMAL(6, 2),
        allowNull: false,
        defaultValue: 0,
        field: 'negative_marks',
      },
      status: {
        type: DataTypes.ENUM('DRAFT', 'SELF_PUBLISHED', 'PUBLISHED', 'ARCHIVED'),
        allowNull: false,
        defaultValue: 'DRAFT',
      },
      publishedAt: {
        type: DataTypes.DATE,
        allowNull: true,
        defaultValue: null,
        field: 'published_at',
      },
      createdBy: {
        type: DataTypes.UUID,
        allowNull: true,
        defaultValue: null,
        field: 'created_by',
        references: {
          model: 'users',
          key: 'id',
        },
        onDelete: 'SET NULL',
      },
      updatedBy: {
        type: DataTypes.UUID,
        allowNull: true,
        defaultValue: null,
        field: 'updated_by',
        references: {
          model: 'users',
          key: 'id',
        },
        onDelete: 'SET NULL',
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
      tableName: 'exam_papers',
      underscored: true,
      timestamps: true,
      paranoid: true,
    }
  );

  return ExamPaper;
}
