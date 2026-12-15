import type { Customer } from '../../domain/entities';
import { NotFoundError } from '../../domain/errors';
import type { CustomerRepository } from '../../domain/repositories';
import type { CreateCustomerInput } from '../dtos/sales.dto';

/** @description Customer directory use cases. */
export class CustomerService {
  /** @param customers - Customer repository. */
  constructor(private readonly customers: CustomerRepository) {}

  /** @param search - Optional name/e-mail fragment. @returns Matching customers. */
  list(search?: string): Promise<Customer[]> {
    return this.customers.findAll(search);
  }

  /**
   * @param id - Customer identifier.
   * @returns The customer.
   * @throws {NotFoundError} When the customer does not exist.
   */
  async get(id: string): Promise<Customer> {
    const customer = await this.customers.findById(id);
    if (!customer) throw new NotFoundError('Customer', id);
    return customer;
  }

  /**
   * @param input - Validated customer payload.
   * @returns The created customer.
   * @throws Prisma `P2002` (mapped to `409`) when the e-mail already exists.
   */
  create(input: CreateCustomerInput): Promise<Customer> {
    return this.customers.create(input);
  }
}
