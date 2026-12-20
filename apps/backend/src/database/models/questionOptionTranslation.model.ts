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
import type { QuestionOption } from './questionOption.model.js';
import type { SupportedLanguage } from './user.model.js';

export class QuestionOptionTranslation extends Model<
  InferAttributes<QuestionOptionTranslation>,
  InferCreationAttributes<QuestionOptionTranslation>
> {
  declare id: CreationOptional<string>;
  declare optionId: ForeignKey<QuestionOption['id']>;
  declare languageCode: SupportedLanguage;
  declare optionText: string;
  declare imageUrl: CreationOptional<string | null>;

  // Associations
  declare option?: NonAttribute<QuestionOption>;
}

export function initQuestionOptionTranslationModel(
  sequelize: Sequelize
): typeof QuestionOptionTranslation {
  QuestionOptionTranslation.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      optionId: {
        type: DataTypes.UUID,
        allowNull: false,
        field: 'option_id',
        references: {
          model: 'question_options',
          key: 'id',
        },
        onDelete: 'CASCADE',
      },
      languageCode: {
        type: DataTypes.ENUM('en', 'gu'),
        allowNull: false,
        field: 'language_code',
      },
      optionText: {
        type: DataTypes.TEXT,
        allowNull: false,
        field: 'option_text',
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
      tableName: 'question_option_translations',
      underscored: true,
      timestamps: false,
      indexes: [
        {
          name: 'uq_question_option_translations_option_lang',
          unique: true,
          fields: ['option_id', 'language_code'],
        },
      ],
    }
  );

  return QuestionOptionTranslation;
}
