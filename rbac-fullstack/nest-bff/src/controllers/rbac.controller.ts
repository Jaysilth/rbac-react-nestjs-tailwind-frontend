import { Body, Controller, Delete, Get, Headers, HttpCode, Param, Post, Put } from '@nestjs/common';
import { SpringProxyService } from '../proxy/spring-proxy.service';

@Controller('api/rbac')
export class RbacBffController {
  constructor(private readonly proxy: SpringProxyService) {}

  @Get('permissions')
  listPermissions(@Headers('authorization') authHeader?: string) {
    return this.proxy.forward({
      method: 'GET',
      path: '/api/rbac/permissions',
      authHeader,
    });
  }

  @Post('permissions')
  createPermission(@Body() body: unknown, @Headers('authorization') authHeader?: string) {
    return this.proxy.forward({
      method: 'POST',
      path: '/api/rbac/permissions',
      authHeader,
      body,
    });
  }

  @Get('roles')
  listRoles(@Headers('authorization') authHeader?: string) {
    return this.proxy.forward({
      method: 'GET',
      path: '/api/rbac/roles',
      authHeader,
    });
  }

  @Get('roles/:id')
  getRole(@Param('id') id: string, @Headers('authorization') authHeader?: string) {
    return this.proxy.forward({
      method: 'GET',
      path: `/api/rbac/roles/${id}`,
      authHeader,
    });
  }

  @Post('roles')
  createRole(@Body() body: unknown, @Headers('authorization') authHeader?: string) {
    return this.proxy.forward({
      method: 'POST',
      path: '/api/rbac/roles',
      authHeader,
      body,
    });
  }

  @Put('roles/:id/permissions')
  updateRolePermissions(@Param('id') id: string, @Body() body: unknown, @Headers('authorization') authHeader?: string) {
    return this.proxy.forward({
      method: 'PUT',
      path: `/api/rbac/roles/${id}/permissions`,
      authHeader,
      body,
    });
  }

  @Put('roles/:id/parents')
  updateRoleParents(@Param('id') id: string, @Body() body: unknown, @Headers('authorization') authHeader?: string) {
    return this.proxy.forward({
      method: 'PUT',
      path: `/api/rbac/roles/${id}/parents`,
      authHeader,
      body,
    });
  }

  @Delete(':id')
  @HttpCode(204)
  deleteRole(@Param('id') id: string, @Headers('authorization') authHeader?: string) {
    return this.proxy.forward({
      method: 'DELETE',
      path: `/api/rbac/roles/${id}`,
      authHeader,
    });
  }
}
