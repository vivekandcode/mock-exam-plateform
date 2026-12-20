import pg from 'pg';
import { Sequelize } from 'sequelize';
import { env } from '../config/env.js';
import { initModels } from './models/index.js';

const isNeonOrRemote =
  env.DATABASE_URL.includes('sslmode=require') ||
  (!env.DATABASE_URL.includes('localhost') && !env.DATABASE_URL.includes('127.0.0.1'));

export const sequelize = env.DATABASE_URL
  ? new Sequelize(env.DATABASE_URL, {
      dialect: 'postgres',
      dialectModule: pg,
      logging: env.NODE_ENV === 'development' ? console.log : false,
      dialectOptions: isNeonOrRemote
        ? {
            ssl: {
              require: true,
              rejectUnauthorized: false,
            },
          }
        : undefined,
    })
  : null;

if (sequelize) {
  initModels(sequelize);
}

export * from './models/index.js';
