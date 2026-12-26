/** Success envelope added by the backend ResponseInterceptor. */
export interface ApiResponse<T> {
  success: boolean;
  statusCode: number;
  message: string;
  data: T;
  timestamp: string;
}

/** Error envelope written by the backend GlobalExceptionFilter. */
export interface ApiErrorResponse {
  success: false;
  statusCode: number;
  error: string;
  message: string | string[];
  timestamp: string;
  path: string;
}

export interface HealthData {
  status: string;
  service: string;
  version: string;
  timestamp: string;
}
