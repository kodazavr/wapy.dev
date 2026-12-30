import dotenv from 'dotenv';
import dotenvExpand from 'dotenv-expand';
import { definePrismaConfig } from 'prisma/config';
import { defineConfig, postgres17, postgresDriver, prisma7Schema } from '@prisma/orm-postgres/config';

dotenvExpand.expand(dotenv.config({ quiet: true }));

export default definePrismaConfig({
  orm: defineConfig({
    contract: prisma7Schema('prisma/schema.prisma', {
      requiredCapabilities: [...postgres17, ...postgresDriver],
    }),
    output: 'src/prisma',
    db: { connection: process.env.DATABASE_URL },
  }),
});
