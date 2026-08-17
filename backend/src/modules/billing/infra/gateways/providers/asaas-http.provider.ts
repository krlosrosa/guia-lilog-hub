import { Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { AsaasProvider } from '~/modules/billing/application/gateways/providers/asaas.provider.abstract';
import type {
  AsaasCheckout,
  AsaasPayment,
  AsaasPaymentListItem,
  AsaasSubscription,
  CreateCheckoutInput,
  CreatePaymentInput,
  CreateSubscriptionInput,
  EnsureCustomerInput,
  ListCustomerPaymentsQuery,
  ListPaymentsQuery,
  SplitInput,
} from '~/modules/billing/application/gateways/providers/asaas.types';
import {
  ASAAS_RESPONSE_INVALID_REASON,
} from '~/modules/billing/domain/billing-reason-codes';
import {
  AsaasProviderError,
  createHttpError,
  createNetworkError,
  extractAsaasErrorMessage,
} from '~/modules/billing/infra/gateways/providers/asaas-http.errors';
import {
  ASAAS_CHECKOUT_REQUEST_TIMEOUT_MS,
  ASAAS_REQUEST_TIMEOUT_MS,
  buildCreateCheckoutPayload,
  buildCreatePaymentPayload,
  buildCreateSubscriptionPayload,
  buildEnsureCustomerPayload,
  buildListCustomerPaymentsQueryParams,
  buildListPaymentsQueryParams,
  buildUpdateSplitPayload,
  mapAsaasCheckoutResponse,
  mapAsaasPaymentListResponse,
  mapAsaasPaymentResponse,
  mapAsaasSubscriptionResponse,
  serializeForLog,
} from '~/modules/billing/infra/gateways/providers/asaas-http.mapper';

type FetchFn = typeof fetch;

@Injectable()
export class AsaasHttpProvider extends AsaasProvider {
  private readonly logger = new Logger(AsaasHttpProvider.name);
  private readonly baseUrl: string;
  private readonly checkoutBaseUrl: string;
  private readonly apiKey: string;
  private readonly fetchFn: FetchFn;

  constructor(
    configService: ConfigService,
    @Optional() fetchFn?: FetchFn,
  ) {
    super();
    this.baseUrl = configService.getOrThrow<string>('ASAAS_BASE_URL').replace(/\/$/, '');
    this.checkoutBaseUrl = configService
      .getOrThrow<string>('ASAAS_CHECKOUT_BASE_URL')
      .replace(/\/$/, '');
    this.apiKey = configService.getOrThrow<string>('ASAAS_API_KEY');
    this.fetchFn = fetchFn ?? fetch;
  }

  async ensureCustomer(
    input: EnsureCustomerInput,
  ): Promise<{ customerId: string }> {
    const body = await this.request<Record<string, unknown>>('POST', '/customers', {
      body: buildEnsureCustomerPayload(input),
    });

    return { customerId: String(body.id) };
  }

  async createSubscription(
    input: CreateSubscriptionInput,
  ): Promise<AsaasSubscription> {
    const body = await this.request<Record<string, unknown>>(
      'POST',
      '/subscriptions',
      { body: buildCreateSubscriptionPayload(input) },
    );

    return mapAsaasSubscriptionResponse(body);
  }

  async updateSubscriptionSplit(id: string, split: SplitInput[]): Promise<void> {
    const payload = buildUpdateSplitPayload(split);
    if (Object.keys(payload).length === 0) {
      return;
    }

    await this.request('PUT', `/subscriptions/${id}`, { body: payload });
  }

  async cancelSubscription(id: string): Promise<void> {
    await this.request('DELETE', `/subscriptions/${id}`);
  }

  async getSubscription(id: string): Promise<AsaasSubscription | null> {
    try {
      const body = await this.request<Record<string, unknown>>(
        'GET',
        `/subscriptions/${encodeURIComponent(id)}`,
      );

      return mapAsaasSubscriptionResponse(body);
    } catch (error) {
      if (
        error instanceof AsaasProviderError &&
        error.statusCode === 404
      ) {
        return null;
      }

      throw error;
    }
  }

  async createPayment(input: CreatePaymentInput): Promise<AsaasPayment> {
    const body = await this.request<Record<string, unknown>>('POST', '/payments', {
      body: buildCreatePaymentPayload(input),
    });

    return mapAsaasPaymentResponse(body);
  }

  async updatePaymentSplit(id: string, split: SplitInput[]): Promise<void> {
    const payload = buildUpdateSplitPayload(split);
    if (Object.keys(payload).length === 0) {
      return;
    }

    await this.request('PUT', `/payments/${id}`, { body: payload });
  }

  async createCheckout(input: CreateCheckoutInput): Promise<AsaasCheckout> {
    const body = await this.request<Record<string, unknown>>('POST', '/checkouts', {
      body: buildCreateCheckoutPayload(input),
      timeoutMs: ASAAS_CHECKOUT_REQUEST_TIMEOUT_MS,
    });

    return mapAsaasCheckoutResponse(body, this.checkoutBaseUrl);
  }

  async cancelCheckout(checkoutId: string): Promise<void> {
    await this.request('POST', `/checkouts/${encodeURIComponent(checkoutId)}/cancel`, {
      timeoutMs: ASAAS_CHECKOUT_REQUEST_TIMEOUT_MS,
    });
  }

  async listCustomerPayments(
    query: ListCustomerPaymentsQuery,
  ): Promise<AsaasPaymentListItem[]> {
    const items: AsaasPaymentListItem[] = [];
    let offset = 0;
    let hasMore = true;

    while (hasMore) {
      const queryString = new URLSearchParams(
        buildListCustomerPaymentsQueryParams(query, offset),
      ).toString();
      const body = await this.request<Record<string, unknown>>(
        'GET',
        `/payments?${queryString}`,
      );
      const page = mapAsaasPaymentListResponse(body);

      items.push(...page.items);
      hasMore = page.hasMore;
      offset += page.limit;
    }

    return items;
  }

  async listPayments(query: ListPaymentsQuery): Promise<AsaasPaymentListItem[]> {
    const items: AsaasPaymentListItem[] = [];
    let offset = 0;
    let hasMore = true;

    while (hasMore) {
      const queryString = new URLSearchParams(
        buildListPaymentsQueryParams(query, offset),
      ).toString();
      const body = await this.request<Record<string, unknown>>(
        'GET',
        `/payments?${queryString}`,
      );
      const page = mapAsaasPaymentListResponse(body);

      items.push(...page.items);
      hasMore = page.hasMore;
      offset += page.limit;
    }

    return items;
  }

  private async request<T>(
    method: string,
    path: string,
    options: { body?: Record<string, unknown>; timeoutMs?: number } = {},
  ): Promise<T> {
    const url = `${this.baseUrl}${path.startsWith('/') ? path : `/${path}`}`;
    const controller = new AbortController();
    const timeout = setTimeout(
      () => controller.abort(),
      options.timeoutMs ?? ASAAS_REQUEST_TIMEOUT_MS,
    );

    try {
      const response = await this.fetchFn(url, {
        method,
        headers: {
          accept: 'application/json',
          'content-type': 'application/json',
          access_token: this.apiKey,
        },
        body: options.body ? JSON.stringify(options.body) : undefined,
        signal: controller.signal,
      });

      const rawBody = await response.text();
      const parsedBody = this.parseJsonBody(rawBody);

      if (!response.ok) {
        if (response.status >= 400 && response.status < 500) {
          this.logger.warn(
            `Asaas ${method} ${path} returned ${response.status}: ${serializeForLog(parsedBody ?? rawBody)}`,
          );
        }

        throw createHttpError(
          response.status,
          extractAsaasErrorMessage(parsedBody ?? rawBody),
        );
      }

      if (parsedBody === null && method !== 'DELETE') {
        throw new AsaasProviderError(
          'Asaas returned an empty response body',
          ASAAS_RESPONSE_INVALID_REASON,
          false,
          response.status,
        );
      }

      return parsedBody as T;
    } catch (error) {
      if (error instanceof AsaasProviderError) {
        throw error;
      }

      throw createNetworkError(error);
    } finally {
      clearTimeout(timeout);
    }
  }

  private parseJsonBody(rawBody: string): unknown {
    if (!rawBody.trim()) {
      return null;
    }

    try {
      return JSON.parse(rawBody) as unknown;
    } catch {
      return rawBody;
    }
  }
}
