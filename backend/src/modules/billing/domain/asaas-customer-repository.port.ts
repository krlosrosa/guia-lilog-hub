export interface AsaasCustomerRecord {
  id: string;
  ownerId: string;
  asaasCustomerId: string;
  createdAt: Date;
  updatedAt: Date;
}

export abstract class AsaasCustomerRepository {
  abstract findByOwnerId(ownerId: string): Promise<AsaasCustomerRecord | null>;

  abstract save(record: AsaasCustomerRecord): Promise<void>;
}
