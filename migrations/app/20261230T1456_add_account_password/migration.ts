#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/954059d9905dc49c7bc1d2e67954b33e4f5e46bcd97fd1140efd53f6a6efbbb9/contract';
import startContract from '../../snapshots/954059d9905dc49c7bc1d2e67954b33e4f5e46bcd97fd1140efd53f6a6efbbb9/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/e24ca1c12e4ac27ba752937f29904e95e8422aca2375486bb7a8c09bf3a01816/contract';
import endContract from '../../snapshots/e24ca1c12e4ac27ba752937f29904e95e8422aca2375486bb7a8c09bf3a01816/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'Account',
        column: col('password', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
