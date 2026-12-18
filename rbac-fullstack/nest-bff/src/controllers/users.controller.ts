import { Body, Controller, Delete, Get, Headers, HttpCode, Param, Patch, Post, Put } from '@nestjs/common';
import { SpringProxyService } from '../proxy/spring-proxy.service';

@Controller('api/users')
export class UsersBffController {
  constructor(private readonly proxy: SpringProxyService) {}

  @Get()
  listUsers(@Headers('authorization') authHeader?: string) {
    return this.proxy.forward({
      method: 'GET',
      path: '/api/users',
      authHeader,
    });
  }

  @Get(':id')
  getUser(@Param('id') id: string, @Headers('authorization') authHeader?: string) {
    return this.proxy.forward({
      method: 'GET',
      path: `/api/users/${id}`,
      authHeader,
    });
  }

  @Post()
  createUser(@Body() body: unknown, @Headers('authorization') authHeader?: string) {
    return this.proxy.forward({
      method: 'POST',
      path: '/api/users',
      authHeader,
      body,
    });
  }

  @Patch(':id')
  updateUser(@Param('id') id: string, @Body() body: unknown, @Headers('authorization') authHeader?: string) {
    return this.proxy.forward({
      method: 'PATCH',
      path: `/api/users/${id}`,
      authHeader,
      body,
    });
  }

  @Put(':id/roles')
  assignRoles(@Param('id') id: string, @Body() body: unknown, @Headers('authorization') authHeader?: string) {
    return this.proxy.forward({
      method: 'PUT',
      path: `/api/users/${id}/roles`,
      authHeader,
      body,
    });
  }

  @Post(':id/permissions')
  grantDirectPermission(@Param('id') id: string, @Body() body: unknown, @Headers('authorization') authHeader?: string) {
    return this.proxy.forward({
      method: 'POST',
      path: `/api/users/${id}/permissions`,
      authHeader,
      body,
    });
  }

  @Put(':id/permissions')
  setDirectPermissions(@Param('id') id: string, @Body() body: unknown, @Headers('authorization') authHeader?: string) {
    return this.proxy.forward({
      method: 'PUT',
      path: `/api/users/${id}/permissions`,
      authHeader,
      body,
    });
  }

  @Delete(':id/permissions/:permissionCode')
  revokeDirectPermission(
    @Param('id') id: string,
    @Param('permissionCode') permissionCode: string,
    @Headers('authorization') authHeader?: string,
  ) {
    return this.proxy.forward({
      method: 'DELETE',
      path: `/api/users/${id}/permissions/${encodeURIComponent(permissionCode)}`,
      authHeader,
    });
  }

  @Delete(':id')
  @HttpCode(204)
  deleteUser(@Param('id') id: string, @Headers('authorization') authHeader?: string) {
    return this.proxy.forward({
      method: 'DELETE',
      path: `/api/users/${id}`,
      authHeader,
    });
  }
}
