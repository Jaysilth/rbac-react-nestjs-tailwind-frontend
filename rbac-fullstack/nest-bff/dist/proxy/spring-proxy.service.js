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
Object.defineProperty(exports, "__esModule", { value: true });
exports.SpringProxyService = void 0;
const common_1 = require("@nestjs/common");
const axios_1 = require("axios");
let SpringProxyService = class SpringProxyService {
    baseUrl;
    constructor() {
        this.baseUrl = (process.env.SPRING_API_URL || 'http://localhost:8080').replace(/\/$/, '');
    }
    async forward(options) {
        try {
            const headers = {
                'Content-Type': 'application/json',
            };
            if (options.authHeader) {
                headers['Authorization'] = options.authHeader;
            }
            const response = await axios_1.default.request({
                method: options.method,
                url: `${this.baseUrl}${options.path}`,
                headers,
                data: options.body,
                params: options.params,
                timeout: 15000,
            });
            return response.data;
        }
        catch (err) {
            const axiosErr = err;
            if (axiosErr.response) {
                const status = axiosErr.response.status || common_1.HttpStatus.BAD_GATEWAY;
                const payload = axiosErr.response.data || {
                    status,
                    detail: axiosErr.message || 'Upstream Spring Boot error',
                };
                throw new common_1.HttpException(payload, status);
            }
            throw new common_1.HttpException({
                status: common_1.HttpStatus.BAD_GATEWAY,
                title: 'Spring Boot Backend Unreachable',
                detail: `Could not reach Spring Boot API at ${this.baseUrl}: ${axiosErr.message}`,
            }, common_1.HttpStatus.BAD_GATEWAY);
        }
    }
};
exports.SpringProxyService = SpringProxyService;
exports.SpringProxyService = SpringProxyService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [])
], SpringProxyService);
//# sourceMappingURL=spring-proxy.service.js.map