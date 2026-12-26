import { apiClient, unwrap } from "@/lib/api";
import type { ApiResponse } from "@/types/api";
import type { ExchangeRates } from "@/types/currency";

export const currencyService = {
  getRates: (): Promise<ExchangeRates> =>
    unwrap(apiClient.get<ApiResponse<ExchangeRates>>("/currency/rates")),
};
