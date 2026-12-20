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
import type { QuestionOptionTranslation } from './questionOptionTranslation.model.js';

export class QuestionOption extends Model<
  InferAttributes<QuestionOption>,
  InferCreationAttributes<QuestionOption>
> {
  declare id: CreationOptional<string>;
  declare questionId: ForeignKey<Question['id']>;
  declare displayOrder: number;
  declare isCorrect: CreationOptional<boolean>;
  declare imageUrl: CreationOptional<string | null>;

  // Associations
  declare question?: NonAttribute<Question>;
  declare translations?: NonAttribute<QuestionOptionTranslation[]>;
}

export function initQuestionOptionModel(sequelize: Sequelize): typeof QuestionOption {
  QuestionOption.init(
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
      displayOrder: {
        type: DataTypes.SMALLINT,
        allowNull: false,
        field: 'display_order',
      },
      isCorrect: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
        field: 'is_correct',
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
      tableName: 'question_options',
      underscored: true,
      timestamps: false,
      indexes: [
        {
          name: 'uq_question_options_question_order',
          unique: true,
          fields: ['question_id', 'display_order'],
        },
      ],
    }
  );

  return QuestionOption;
}
