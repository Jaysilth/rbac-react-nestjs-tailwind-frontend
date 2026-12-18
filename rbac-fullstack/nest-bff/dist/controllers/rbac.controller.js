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
exports.RbacBffController = void 0;
const common_1 = require("@nestjs/common");
const spring_proxy_service_1 = require("../proxy/spring-proxy.service");
let RbacBffController = class RbacBffController {
    proxy;
    constructor(proxy) {
        this.proxy = proxy;
    }
    listPermissions(authHeader) {
        return this.proxy.forward({
            method: 'GET',
            path: '/api/rbac/permissions',
            authHeader,
        });
    }
    createPermission(body, authHeader) {
        return this.proxy.forward({
            method: 'POST',
            path: '/api/rbac/permissions',
            authHeader,
            body,
        });
    }
    listRoles(authHeader) {
        return this.proxy.forward({
            method: 'GET',
            path: '/api/rbac/roles',
            authHeader,
        });
    }
    getRole(id, authHeader) {
        return this.proxy.forward({
            method: 'GET',
            path: `/api/rbac/roles/${id}`,
            authHeader,
        });
    }
    createRole(body, authHeader) {
        return this.proxy.forward({
            method: 'POST',
            path: '/api/rbac/roles',
            authHeader,
            body,
        });
    }
    updateRolePermissions(id, body, authHeader) {
        return this.proxy.forward({
            method: 'PUT',
            path: `/api/rbac/roles/${id}/permissions`,
            authHeader,
            body,
        });
    }
    updateRoleParents(id, body, authHeader) {
        return this.proxy.forward({
            method: 'PUT',
            path: `/api/rbac/roles/${id}/parents`,
            authHeader,
            body,
        });
    }
    deleteRole(id, authHeader) {
        return this.proxy.forward({
            method: 'DELETE',
            path: `/api/rbac/roles/${id}`,
            authHeader,
        });
    }
};
exports.RbacBffController = RbacBffController;
__decorate([
    (0, common_1.Get)('permissions'),
    __param(0, (0, common_1.Headers)('authorization')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], RbacBffController.prototype, "listPermissions", null);
__decorate([
    (0, common_1.Post)('permissions'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Headers)('authorization')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], RbacBffController.prototype, "createPermission", null);
__decorate([
    (0, common_1.Get)('roles'),
    __param(0, (0, common_1.Headers)('authorization')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], RbacBffController.prototype, "listRoles", null);
__decorate([
    (0, common_1.Get)('roles/:id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Headers)('authorization')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], RbacBffController.prototype, "getRole", null);
__decorate([
    (0, common_1.Post)('roles'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Headers)('authorization')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], RbacBffController.prototype, "createRole", null);
__decorate([
    (0, common_1.Put)('roles/:id/permissions'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Headers)('authorization')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, String]),
    __metadata("design:returntype", void 0)
], RbacBffController.prototype, "updateRolePermissions", null);
__decorate([
    (0, common_1.Put)('roles/:id/parents'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Headers)('authorization')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, String]),
    __metadata("design:returntype", void 0)
], RbacBffController.prototype, "updateRoleParents", null);
__decorate([
    (0, common_1.Delete)(':id'),
    (0, common_1.HttpCode)(204),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Headers)('authorization')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], RbacBffController.prototype, "deleteRole", null);
exports.RbacBffController = RbacBffController = __decorate([
    (0, common_1.Controller)('api/rbac'),
    __metadata("design:paramtypes", [spring_proxy_service_1.SpringProxyService])
], RbacBffController);
//# sourceMappingURL=rbac.controller.js.map