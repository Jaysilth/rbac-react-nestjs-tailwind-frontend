"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppModule = void 0;
const common_1 = require("@nestjs/common");
const spring_proxy_service_1 = require("./proxy/spring-proxy.service");
const auth_controller_1 = require("./controllers/auth.controller");
const users_controller_1 = require("./controllers/users.controller");
const rbac_controller_1 = require("./controllers/rbac.controller");
const audit_controller_1 = require("./controllers/audit.controller");
let AppModule = class AppModule {
};
exports.AppModule = AppModule;
exports.AppModule = AppModule = __decorate([
    (0, common_1.Module)({
        imports: [],
        controllers: [
            auth_controller_1.AuthBffController,
            users_controller_1.UsersBffController,
            rbac_controller_1.RbacBffController,
            audit_controller_1.AuditBffController,
        ],
        providers: [spring_proxy_service_1.SpringProxyService],
    })
], AppModule);
//# sourceMappingURL=app.module.js.map