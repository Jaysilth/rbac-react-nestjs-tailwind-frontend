import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import axios, { AxiosError, Method } from 'axios';

@Injectable()
export class SpringProxyService {
  private readonly baseUrl: string;

  constructor() {
    this.baseUrl = (process.env.SPRING_API_URL || 'http://localhost:8080').replace(/\/$/, '');
  }

  async forward<T = unknown>(options: {
    method: Method;
    path: string;
    authHeader?: string;
    body?: unknown;
    params?: Record<string, unknown>;
  }): Promise<T> {
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (options.authHeader) {
        headers['Authorization'] = options.authHeader;
      }

      const response = await axios.request<T>({
        method: options.method,
        url: `${this.baseUrl}${options.path}`,
        headers,
        data: options.body,
        params: options.params,
        timeout: 15000,
      });

      return response.data;
    } catch (err) {
      const axiosErr = err as AxiosError<Record<string, unknown>>;
      if (axiosErr.response) {
        const status = axiosErr.response.status || HttpStatus.BAD_GATEWAY;
        const payload = axiosErr.response.data || {
          status,
          detail: axiosErr.message || 'Upstream Spring Boot error',
        };
        throw new HttpException(payload, status);
      }
      throw new HttpException(
        {
          status: HttpStatus.BAD_GATEWAY,
          title: 'Spring Boot Backend Unreachable',
          detail: `Could not reach Spring Boot API at ${this.baseUrl}: ${axiosErr.message}`,
        },
        HttpStatus.BAD_GATEWAY,
      );
    }
  }
}
