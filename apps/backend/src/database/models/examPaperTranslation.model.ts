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
import type { ExamPaper } from './examPaper.model.js';
import type { SupportedLanguage } from './user.model.js';

export class ExamPaperTranslation extends Model<
  InferAttributes<ExamPaperTranslation>,
  InferCreationAttributes<ExamPaperTranslation>
> {
  declare id: CreationOptional<string>;
  declare examPaperId: ForeignKey<ExamPaper['id']>;
  declare languageCode: SupportedLanguage;
  declare title: string;
  declare description: CreationOptional<string | null>;
  declare instructions: CreationOptional<string | null>;

  // Associations
  declare examPaper?: NonAttribute<ExamPaper>;
}

export function initExamPaperTranslationModel(
  sequelize: Sequelize
): typeof ExamPaperTranslation {
  ExamPaperTranslation.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      examPaperId: {
        type: DataTypes.UUID,
        allowNull: false,
        field: 'exam_paper_id',
        references: {
          model: 'exam_papers',
          key: 'id',
        },
        onDelete: 'CASCADE',
      },
      languageCode: {
        type: DataTypes.ENUM('en', 'gu'),
        allowNull: false,
        field: 'language_code',
      },
      title: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },
      description: {
        type: DataTypes.TEXT,
        allowNull: true,
        defaultValue: null,
      },
      instructions: {
        type: DataTypes.TEXT,
        allowNull: true,
        defaultValue: null,
      },
    },
    {
      sequelize,
      tableName: 'exam_paper_translations',
      underscored: true,
      timestamps: false,
      indexes: [
        {
          name: 'uq_exam_paper_translations_paper_lang',
          unique: true,
          fields: ['exam_paper_id', 'language_code'],
        },
      ],
    }
  );

  return ExamPaperTranslation;
}
