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
import type { Question } from './question.model.js';
import type { SupportedLanguage } from './user.model.js';

export class QuestionTranslation extends Model<
  InferAttributes<QuestionTranslation>,
  InferCreationAttributes<QuestionTranslation>
> {
  declare id: CreationOptional<string>;
  declare questionId: ForeignKey<Question['id']>;
  declare languageCode: SupportedLanguage;
  declare questionText: string;
  declare explanation: CreationOptional<string | null>;
  declare imageUrl: CreationOptional<string | null>;

  // Associations
  declare question?: NonAttribute<Question>;
}

export function initQuestionTranslationModel(
  sequelize: Sequelize
): typeof QuestionTranslation {
  QuestionTranslation.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      questionId: {
        type: DataTypes.UUID,
        allowNull: false,
        field: 'question_id',
        references: {
          model: 'questions',
          key: 'id',
        },
        onDelete: 'CASCADE',
      },
      languageCode: {
        type: DataTypes.ENUM('en', 'gu'),
        allowNull: false,
        field: 'language_code',
      },
      questionText: {
        type: DataTypes.TEXT,
        allowNull: false,
        field: 'question_text',
      },
      explanation: {
        type: DataTypes.TEXT,
        allowNull: true,
        defaultValue: null,
      },
      imageUrl: {
        type: DataTypes.TEXT,
        allowNull: true,
        defaultValue: null,
        field: 'image_url',
      },
    },
    {
      sequelize,
      tableName: 'question_translations',
      underscored: true,
      timestamps: false,
      indexes: [
        {
          name: 'uq_question_translations_question_lang',
          unique: true,
          fields: ['question_id', 'language_code'],
        },
      ],
    }
  );

  return QuestionTranslation;
}
