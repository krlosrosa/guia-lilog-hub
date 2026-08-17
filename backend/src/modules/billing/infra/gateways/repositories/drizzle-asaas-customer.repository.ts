import { Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';

import { DrizzleService } from '~/core/database/drizzle.service';
import { asaasCustomers } from '~/core/database/schema/asaas-customers.schema';
import {
  AsaasCustomerRepository,
  type AsaasCustomerRecord,
} from '~/modules/billing/domain/asaas-customer-repository.port';
import {
  asaasCustomerToRecord,
  asaasCustomerToRow,
} from '~/modules/billing/infra/gateways/repositories/asaas-customer.mapper';

@Injectable()
export class DrizzleAsaasCustomerRepository extends AsaasCustomerRepository {
  constructor(private readonly drizzleService: DrizzleService) {
    super();
  }

  async findByOwnerId(ownerId: string): Promise<AsaasCustomerRecord | null> {
    const rows = await this.drizzleService.db
      .select()
      .from(asaasCustomers)
      .where(eq(asaasCustomers.ownerId, ownerId))
      .limit(1);

    const row = rows[0];
    return row ? asaasCustomerToRecord(row) : null;
  }

  async save(record: AsaasCustomerRecord): Promise<void> {
    const existing = await this.findByOwnerId(record.ownerId);
    const rowValues = asaasCustomerToRow(record);

    if (existing) {
      await this.drizzleService.db
        .update(asaasCustomers)
        .set({
          asaasCustomerId: rowValues.asaasCustomerId,
          updatedAt: rowValues.updatedAt,
        })
        .where(eq(asaasCustomers.id, existing.id));
      return;
    }

    await this.drizzleService.db.insert(asaasCustomers).values(rowValues);
  }
}
