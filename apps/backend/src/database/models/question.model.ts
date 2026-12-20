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
import type { QuestionTranslation } from './questionTranslation.model.js';
import type { User } from './user.model.js';

export type DifficultyLevel = 'EASY' | 'MEDIUM' | 'HARD';

export class Question extends Model<
  InferAttributes<Question>,
  InferCreationAttributes<Question>
> {
  declare id: CreationOptional<string>;
  declare subject: CreationOptional<string | null>;
  declare topic: CreationOptional<string | null>;
  declare difficulty: CreationOptional<DifficultyLevel>;
  declare defaultMarks: CreationOptional<string>;
  declare negativeMarks: CreationOptional<string>;
  declare imageUrl: CreationOptional<string | null>;
  declare isActive: CreationOptional<boolean>;
  declare createdBy: CreationOptional<ForeignKey<User['id']> | null>;
  declare updatedBy: CreationOptional<ForeignKey<User['id']> | null>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
  declare deletedAt: CreationOptional<Date | null>;

  // Associations
  declare translations?: NonAttribute<QuestionTranslation[]>;
  declare options?: NonAttribute<QuestionOption[]>;
}

export function initQuestionModel(sequelize: Sequelize): typeof Question {
  Question.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      subject: {
        type: DataTypes.STRING(100),
        allowNull: true,
        defaultValue: null,
      },
      topic: {
        type: DataTypes.STRING(100),
        allowNull: true,
        defaultValue: null,
      },
      difficulty: {
        type: DataTypes.ENUM('EASY', 'MEDIUM', 'HARD'),
        allowNull: false,
        defaultValue: 'MEDIUM',
      },
      defaultMarks: {
        type: DataTypes.DECIMAL(6, 2),
        allowNull: false,
        defaultValue: 1.0,
        field: 'default_marks',
      },
      negativeMarks: {
        type: DataTypes.DECIMAL(6, 2),
        allowNull: false,
        defaultValue: 0.0,
        field: 'negative_marks',
      },
      imageUrl: {
        type: DataTypes.TEXT,
        allowNull: true,
        defaultValue: null,
        field: 'image_url',
      },
      isActive: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
        field: 'is_active',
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
      tableName: 'questions',
      underscored: true,
      timestamps: true,
      paranoid: true,
    }
  );

  return Question;
}
