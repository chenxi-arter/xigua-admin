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
exports.DramaReportController = void 0;
const common_1 = require("@nestjs/common");
const admin_jwt_auth_guard_1 = require("../guards/admin-jwt-auth.guard");
const report_service_1 = require("./report.service");
let DramaReportController = class DramaReportController {
    reports;
    constructor(reports) {
        this.reports = reports;
    }
    settings(req) {
        this.adminId(req);
        return this.reports.getSettings();
    }
    update(req, body) {
        return this.reports.saveSettings(body, this.adminId(req));
    }
    test(req) {
        this.adminId(req);
        return this.reports.testSettings();
    }
    automatic(req) {
        this.adminId(req);
        return this.reports.automatic();
    }
    changePlan(req, input) {
        return this.reports.changePlan(input, this.adminId(req));
    }
    list(page, state, id, view, keyword) {
        return this.reports.status(Math.min(10000000, Math.max(1, parseInt(page) || 1)), state || '', parseInt(id) || 0, view === 'manual'
            ? typeof keyword === 'string'
                ? keyword.trim().slice(0, 100)
                : ''
            : undefined);
    }
    history(id) {
        return this.reports.history(id);
    }
    async upload(req, id, revision) {
        this.adminId(req);
        const result = await this.reports.upload(id, revision);
        void this.reports.send();
        return result;
    }
    adminId(req) {
        if (!req.admin?.id)
            throw new common_1.ForbiddenException('请先登录管理端');
        return req.admin.id;
    }
};
exports.DramaReportController = DramaReportController;
__decorate([
    (0, common_1.Get)('settings'),
    (0, common_1.Header)('Cache-Control', 'no-store'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], DramaReportController.prototype, "settings", null);
__decorate([
    (0, common_1.Post)('settings'),
    (0, common_1.Header)('Cache-Control', 'no-store'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], DramaReportController.prototype, "update", null);
__decorate([
    (0, common_1.Post)('settings/test'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], DramaReportController.prototype, "test", null);
__decorate([
    (0, common_1.Get)('automatic'),
    (0, common_1.Header)('Cache-Control', 'no-store'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], DramaReportController.prototype, "automatic", null);
__decorate([
    (0, common_1.Post)('automatic'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], DramaReportController.prototype, "changePlan", null);
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Query)('page')),
    __param(1, (0, common_1.Query)('state')),
    __param(2, (0, common_1.Query)('seriesId')),
    __param(3, (0, common_1.Query)('view')),
    __param(4, (0, common_1.Query)('keyword')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, String, String]),
    __metadata("design:returntype", void 0)
], DramaReportController.prototype, "list", null);
__decorate([
    (0, common_1.Get)(':id/history'),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number]),
    __metadata("design:returntype", void 0)
], DramaReportController.prototype, "history", null);
__decorate([
    (0, common_1.Post)(':id/upload'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(2, (0, common_1.Body)('revision')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Number, Number]),
    __metadata("design:returntype", Promise)
], DramaReportController.prototype, "upload", null);
exports.DramaReportController = DramaReportController = __decorate([
    (0, common_1.UseGuards)(admin_jwt_auth_guard_1.AdminJwtAuthGuard),
    (0, common_1.Controller)('admin/drama-reports'),
    __metadata("design:paramtypes", [report_service_1.DramaReportService])
], DramaReportController);
//# sourceMappingURL=report.controller.js.map