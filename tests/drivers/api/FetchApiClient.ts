import type { ApiClient, ApiResponse, MultipartFile, RequestOptions } from "@drivers/api/ApiClient";

export interface FetchApiClientOptions {
  baseUrl: string;
  defaultHeaders?: Record<string, string>;
  defaultTimeout?: number;
}

/**
 * Wraps a native `Response` to satisfy the `ApiResponse` contract. Headers are
 * snapshotted eagerly into a plain object so callers never touch the Fetch
 * `Headers` type directly.
 */
class FetchApiResponse implements ApiResponse {
  private readonly response: Response;
  private readonly headersSnapshot: Record<string, string>;

  constructor(response: Response) {
    this.response = response;
    const snapshot: Record<string, string> = {};
    this.response.headers.forEach((value, key) => {
      snapshot[key] = value;
    });
    this.headersSnapshot = snapshot;
  }

  status(): number {
    return this.response.status;
  }

  ok(): boolean {
    return this.response.ok;
  }

  url(): string {
    return this.response.url;
  }

  headers(): Record<string, string> {
    return { ...this.headersSnapshot };
  }
}

/**
 * Single fetch-based implementation of `ApiClient`, shared by every UI adapter
 * (Playwright/Selenium/Cypress) — HTTP does not need a per-framework adapter.
 * Built on native `fetch` (Bun/Node/browser), no external dependencies.
 */
export class FetchApiClient implements ApiClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly defaultTimeout: number | undefined;
  private authToken: string | null = null;

  constructor(options: FetchApiClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/+$/, "");
    this.defaultHeaders = { ...(options.defaultHeaders ?? {}) };
    this.defaultTimeout = options.defaultTimeout;
  }

  setAuthToken(token: string | null): void {
    this.authToken = token;
  }

  async get<TBody>(endpoint: string, opts?: RequestOptions): Promise<[ApiResponse, TBody]> {
    const [response, body] = await this.request<TBody>("GET", endpoint, undefined, opts);
    return [response, body];
  }

  async post<TBody, TPayload>(
    endpoint: string,
    data: TPayload,
    opts?: RequestOptions
  ): Promise<[ApiResponse, TBody, TPayload]> {
    const [response, body] = await this.request<TBody>("POST", endpoint, this.jsonBody(data), opts);
    return [response, body, data];
  }

  async put<TBody, TPayload>(
    endpoint: string,
    data: TPayload,
    opts?: RequestOptions
  ): Promise<[ApiResponse, TBody, TPayload]> {
    const [response, body] = await this.request<TBody>("PUT", endpoint, this.jsonBody(data), opts);
    return [response, body, data];
  }

  async patch<TBody, TPayload>(
    endpoint: string,
    data: TPayload,
    opts?: RequestOptions
  ): Promise<[ApiResponse, TBody, TPayload]> {
    const [response, body] = await this.request<TBody>("PATCH", endpoint, this.jsonBody(data), opts);
    return [response, body, data];
  }

  async delete<TBody>(endpoint: string, opts?: RequestOptions): Promise<[ApiResponse, TBody]> {
    const [response, body] = await this.request<TBody>("DELETE", endpoint, undefined, opts);
    return [response, body];
  }

  async postForm<TBody>(
    endpoint: string,
    form: Record<string, string>,
    opts?: RequestOptions
  ): Promise<[ApiResponse, TBody, Record<string, string>]> {
    const body: FetchRequestBody = {
      payload: new URLSearchParams(form).toString(),
      contentType: "application/x-www-form-urlencoded",
    };
    const [response, respBody] = await this.request<TBody>("POST", endpoint, body, opts);
    return [response, respBody, form];
  }

  async postMultipart<TBody>(
    endpoint: string,
    fields: Record<string, string>,
    files: Record<string, MultipartFile>,
    opts?: RequestOptions
  ): Promise<[ApiResponse, TBody]> {
    const form = new FormData();
    for (const [key, value] of Object.entries(fields)) {
      form.append(key, value);
    }
    for (const [key, file] of Object.entries(files)) {
      const blob = new Blob([file.content as unknown as BlobPart], {
        type: file.contentType ?? "application/octet-stream",
      });
      form.append(key, blob, file.filename);
    }
    // contentType deliberately omitted: FormData's own multipart boundary must be set by
    // fetch itself, never hardcoded here (see ApiClient.postMultipart's doc comment).
    const [response, body] = await this.request<TBody>("POST", endpoint, { payload: form }, opts);
    return [response, body];
  }

  private jsonBody(data: unknown): FetchRequestBody {
    return {
      payload: JSON.stringify(data),
      contentType: "application/json",
    };
  }

  private buildUrl(endpoint: string, params?: Record<string, string>): string {
    const path = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
    const url = `${this.baseUrl}${path}`;
    if (!params || Object.keys(params).length === 0) {
      return url;
    }
    const query = new URLSearchParams(params).toString();
    const separator = url.includes("?") ? "&" : "?";
    return `${url}${separator}${query}`;
  }

  private buildHeaders(contentType: string | undefined, opts?: RequestOptions): Record<string, string> {
    const headers: Record<string, string> = { ...this.defaultHeaders };
    if (contentType) {
      headers["Content-Type"] = contentType;
    }
    if (this.authToken) {
      headers["Authorization"] = `Bearer ${this.authToken}`;
    }
    if (opts?.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers[key] = value;
      }
    }
    return headers;
  }

  private async request<TBody>(
    method: string,
    endpoint: string,
    body: FetchRequestBody | undefined,
    opts?: RequestOptions
  ): Promise<[ApiResponse, TBody]> {
    const url = this.buildUrl(endpoint, opts?.params);
    const headers = this.buildHeaders(body?.contentType, opts);
    const timeout = opts?.timeout ?? this.defaultTimeout;

    const controller = new AbortController();
    let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
    if (timeout !== undefined) {
      timeoutHandle = setTimeout(() => controller.abort(), timeout);
    }

    let rawResponse: Response;
    try {
      rawResponse = await fetch(url, {
        method,
        headers,
        body: body?.payload,
        signal: controller.signal,
      });
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        throw new Error(`FetchApiClient: request to ${url} timed out after ${String(timeout)}ms`);
      }
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`FetchApiClient: network error on ${method} ${url}: ${message}`);
    } finally {
      if (timeoutHandle !== undefined) {
        clearTimeout(timeoutHandle);
      }
    }

    const parsedBody = await this.parseBody<TBody>(rawResponse);
    return [new FetchApiResponse(rawResponse), parsedBody];
  }

  private async parseBody<TBody>(response: Response): Promise<TBody> {
    const text = await response.text();
    if (text.length === 0) {
      return null as unknown as TBody;
    }
    try {
      return JSON.parse(text) as TBody;
    } catch {
      return text as unknown as TBody;
    }
  }
}

interface FetchRequestBody {
  payload: string | FormData;
  /** Omitted for `FormData` payloads — the multipart boundary must come from fetch itself. */
  contentType?: string;
}
