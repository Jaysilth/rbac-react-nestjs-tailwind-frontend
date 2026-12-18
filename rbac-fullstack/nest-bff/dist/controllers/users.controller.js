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
exports.UsersBffController = void 0;
const common_1 = require("@nestjs/common");
const spring_proxy_service_1 = require("../proxy/spring-proxy.service");
let UsersBffController = class UsersBffController {
    proxy;
    constructor(proxy) {
        this.proxy = proxy;
    }
    listUsers(authHeader) {
        return this.proxy.forward({
            method: 'GET',
            path: '/api/users',
            authHeader,
        });
    }
    getUser(id, authHeader) {
        return this.proxy.forward({
            method: 'GET',
            path: `/api/users/${id}`,
            authHeader,
        });
    }
    createUser(body, authHeader) {
        return this.proxy.forward({
            method: 'POST',
            path: '/api/users',
            authHeader,
            body,
        });
    }
    updateUser(id, body, authHeader) {
        return this.proxy.forward({
            method: 'PATCH',
            path: `/api/users/${id}`,
            authHeader,
            body,
        });
    }
    assignRoles(id, body, authHeader) {
        return this.proxy.forward({
            method: 'PUT',
            path: `/api/users/${id}/roles`,
            authHeader,
            body,
        });
    }
    grantDirectPermission(id, body, authHeader) {
        return this.proxy.forward({
            method: 'POST',
            path: `/api/users/${id}/permissions`,
            authHeader,
            body,
        });
    }
    setDirectPermissions(id, body, authHeader) {
        return this.proxy.forward({
            method: 'PUT',
            path: `/api/users/${id}/permissions`,
            authHeader,
            body,
        });
    }
    revokeDirectPermission(id, permissionCode, authHeader) {
        return this.proxy.forward({
            method: 'DELETE',
            path: `/api/users/${id}/permissions/${encodeURIComponent(permissionCode)}`,
            authHeader,
        });
    }
    deleteUser(id, authHeader) {
        return this.proxy.forward({
            method: 'DELETE',
            path: `/api/users/${id}`,
            authHeader,
        });
    }
};
exports.UsersBffController = UsersBffController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Headers)('authorization')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], UsersBffController.prototype, "listUsers", null);
__decorate([
    (0, common_1.Get)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Headers)('authorization')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], UsersBffController.prototype, "getUser", null);
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Headers)('authorization')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], UsersBffController.prototype, "createUser", null);
__decorate([
    (0, common_1.Patch)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Headers)('authorization')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, String]),
    __metadata("design:returntype", void 0)
], UsersBffController.prototype, "updateUser", null);
__decorate([
    (0, common_1.Put)(':id/roles'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Headers)('authorization')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, String]),
    __metadata("design:returntype", void 0)
], UsersBffController.prototype, "assignRoles", null);
__decorate([
    (0, common_1.Post)(':id/permissions'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Headers)('authorization')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, String]),
    __metadata("design:returntype", void 0)
], UsersBffController.prototype, "grantDirectPermission", null);
__decorate([
    (0, common_1.Put)(':id/permissions'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Headers)('authorization')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, String]),
    __metadata("design:returntype", void 0)
], UsersBffController.prototype, "setDirectPermissions", null);
__decorate([
    (0, common_1.Delete)(':id/permissions/:permissionCode'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Param)('permissionCode')),
    __param(2, (0, common_1.Headers)('authorization')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String]),
    __metadata("design:returntype", void 0)
], UsersBffController.prototype, "revokeDirectPermission", null);
__decorate([
    (0, common_1.Delete)(':id'),
    (0, common_1.HttpCode)(204),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Headers)('authorization')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], UsersBffController.prototype, "deleteUser", null);
exports.UsersBffController = UsersBffController = __decorate([
    (0, common_1.Controller)('api/users'),
    __metadata("design:paramtypes", [spring_proxy_service_1.SpringProxyService])
], UsersBffController);
//# sourceMappingURL=users.controller.js.map