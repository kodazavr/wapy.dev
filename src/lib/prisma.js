import postgres from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';
import contract from '@/prisma/contract.json';

export const db = globalThis.wapyDatabase ?? postgres({
  contract: contractFromJson(contract),
  url: process.env.DATABASE_URL,
});

if (process.env.NODE_ENV !== 'production') globalThis.wapyDatabase = db;
