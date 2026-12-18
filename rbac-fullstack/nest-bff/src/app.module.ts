import { Module } from '@nestjs/common';
import { SpringProxyService } from './proxy/spring-proxy.service';
import { AuthBffController } from './controllers/auth.controller';
import { UsersBffController } from './controllers/users.controller';
import { RbacBffController } from './controllers/rbac.controller';
import { AuditBffController } from './controllers/audit.controller';

@Module({
  imports: [],
  controllers: [
    AuthBffController,
    UsersBffController,
    RbacBffController,
    AuditBffController,
  ],
  providers: [SpringProxyService],
})
export class AppModule {}
