import { Controller, Get, Headers, Param, Post, Query } from '@nestjs/common';
import { SpringProxyService } from '../proxy/spring-proxy.service';

@Controller('api/audit')
export class AuditBffController {
  constructor(private readonly proxy: SpringProxyService) {}

  @Get('logs')
  listLogs(
    @Query('actorEmail') actorEmail?: string,
    @Query('targetUserId') targetUserId?: string,
    @Headers('authorization') authHeader?: string,
  ) {
    const params: Record<string, string> = {};
    if (actorEmail) params.actorEmail = actorEmail;
    if (targetUserId) params.targetUserId = targetUserId;

    return this.proxy.forward({
      method: 'GET',
      path: '/api/audit/logs',
      authHeader,
      params,
    });
  }

  @Post('logs/:logId/revert')
  revertEntry(@Param('logId') logId: string, @Headers('authorization') authHeader?: string) {
    return this.proxy.forward({
      method: 'POST',
      path: `/api/audit/logs/${logId}/revert`,
      authHeader,
    });
  }

  @Post('revert-by-actor')
  revertByActor(@Query('actorEmail') actorEmail: string, @Headers('authorization') authHeader?: string) {
    return this.proxy.forward({
      method: 'POST',
      path: '/api/audit/revert-by-actor',
      authHeader,
      params: { actorEmail },
    });
  }
}
