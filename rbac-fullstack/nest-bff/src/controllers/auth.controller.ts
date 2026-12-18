import { Body, Controller, Get, Headers, Post } from '@nestjs/common';
import { SpringProxyService } from '../proxy/spring-proxy.service';

@Controller('api/auth')
export class AuthBffController {
  constructor(private readonly proxy: SpringProxyService) {}

  @Post('login')
  login(@Body() body: unknown) {
    return this.proxy.forward({
      method: 'POST',
      path: '/api/auth/login',
      body,
    });
  }

  @Post('register')
  register(@Body() body: unknown) {
    return this.proxy.forward({
      method: 'POST',
      path: '/api/auth/register',
      body,
    });
  }

  @Get('me')
  me(@Headers('authorization') authHeader?: string) {
    return this.proxy.forward({
      method: 'GET',
      path: '/api/auth/me',
      authHeader,
    });
  }
}
