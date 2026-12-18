"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuditBffController = void 0;
const common_1 = require("@nestjs/common");
const spring_proxy_service_1 = require("../proxy/spring-proxy.service");
let AuditBffController = class AuditBffController {
    proxy;
    constructor(proxy) {
        this.proxy = proxy;
    }
    listLogs(actorEmail, targetUserId, authHeader) {
        const params = {};
        if (actorEmail)
            params.actorEmail = actorEmail;
        if (targetUserId)
            params.targetUserId = targetUserId;
        return this.proxy.forward({
            method: 'GET',
            path: '/api/audit/logs',
            authHeader,
            params,
        });
    }
    revertEntry(logId, authHeader) {
        return this.proxy.forward({
            method: 'POST',
            path: `/api/audit/logs/${logId}/revert`,
            authHeader,
        });
    }
    revertByActor(actorEmail, authHeader) {
        return this.proxy.forward({
            method: 'POST',
            path: '/api/audit/revert-by-actor',
            authHeader,
            params: { actorEmail },
        });
    }
};
exports.AuditBffController = AuditBffController;
__decorate([
    (0, common_1.Get)('logs'),
    __param(0, (0, common_1.Query)('actorEmail')),
    __param(1, (0, common_1.Query)('targetUserId')),
    __param(2, (0, common_1.Headers)('authorization')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String]),
    __metadata("design:returntype", void 0)
], AuditBffController.prototype, "listLogs", null);
__decorate([
    (0, common_1.Post)('logs/:logId/revert'),
    __param(0, (0, common_1.Param)('logId')),
    __param(1, (0, common_1.Headers)('authorization')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], AuditBffController.prototype, "revertEntry", null);
__decorate([
    (0, common_1.Post)('revert-by-actor'),
    __param(0, (0, common_1.Query)('actorEmail')),
    __param(1, (0, common_1.Headers)('authorization')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], AuditBffController.prototype, "revertByActor", null);
exports.AuditBffController = AuditBffController = __decorate([
    (0, common_1.Controller)('api/audit'),
    __metadata("design:paramtypes", [spring_proxy_service_1.SpringProxyService])
], AuditBffController);
//# sourceMappingURL=audit.controller.js.map