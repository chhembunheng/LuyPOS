using LuyPOS.Api.Modules.Finance.Application;
using LuyPOS.Api.Modules.Identity.Domain;
using LuyPOS.Api.Modules.Identity.Presentation;
using LuyPOS.Api.Modules.Ordering.Application.Contracts;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LuyPOS.Api.Modules.Finance.Presentation;

[ApiController]
[Route("api/expenses")]
[Authorize(Policy = "expense.view")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class ExpensesController(FinanceService service) : ControllerBase
{
    [HttpGet]
    public Task<FinancePage<ExpenseView>> List([FromQuery] ExpenseQuery query, CancellationToken ct) => service.ExpensesAsync(query, ct);

    [HttpPost]
    [Authorize(Policy = "expense.manage")]
    public Task<ExpenseView> Record(ExpenseRequest request, CancellationToken ct) => service.CreateExpenseAsync(request, User.EmployeeId(), ct);

    [HttpPost("{id:long}/void")]
    [Authorize(Policy = "expense.manage")]
    public Task<ExpenseView> Void(long id, RejectOrderRequest request, CancellationToken ct) =>
        service.VoidExpenseAsync(id, request.Reason, User.EmployeeId(), ct);
}

[ApiController]
[Route("api/shifts")]
[Authorize(Policy = "shift.view")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class ShiftsController(FinanceService service) : ControllerBase
{
    [HttpGet]
    public Task<FinancePage<ShiftRow>> List([FromQuery] FinanceQuery query, CancellationToken ct) =>
        service.ShiftsAsync(query, VisibleEmployee, ct);

    [HttpGet("current")]
    public Task<ShiftView?> Current(CancellationToken ct) => service.CurrentAsync(User.EmployeeId(), ct);

    [HttpGet("{id:long}")]
    public Task<ShiftView> Detail(long id, CancellationToken ct) => service.ShiftAsync(id, VisibleEmployee, ct);

    [HttpPost]
    [Authorize(Policy = "shift.open")]
    public Task<ShiftView> Open(OpenShiftRequest request, CancellationToken ct) =>
        service.OpenAsync(request, User.EmployeeId(), User.Identity!.Name!, ct);

    [HttpPost("{id:long}/cash")]
    [Authorize(Policy = "shift.cash")]
    public Task<ShiftView> Cash(long id, ManualCashRequest request, CancellationToken ct) =>
        service.AdjustAsync(id, request, User.EmployeeId(), ct);

    [HttpPost("{id:long}/close")]
    [Authorize(Policy = "shift.close")]
    public Task<ShiftView> Close(long id, CloseShiftRequest request, CancellationToken ct) =>
        service.CloseAsync(id, request, User.EmployeeId(), ct);

    private long? VisibleEmployee => User.HasClaim(PermissionCatalog.Claim, "shift.all") ? null : User.EmployeeId();
}

[ApiController]
[Route("api/reports")]
[Authorize(Policy = "report.view")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class ReportsController(ReportService service) : ControllerBase
{
    [HttpGet]
    public Task<ReportView> Read([FromQuery] ReportQuery query, CancellationToken ct) => service.ReportAsync(query, User.ToEmployeeSession(), ct);

    [HttpGet("excel")]
    [Authorize(Policy = "report.export")]
    public async Task<IActionResult> Excel([FromQuery] ReportQuery query, CancellationToken ct)
    {
        var report = await service.ReportAsync(query, User.ToEmployeeSession(), ct);
        return File(SpreadsheetReport.Create(report), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            $"luypos-{query.Kind}-{report.From:yyyyMMdd}-{report.To:yyyyMMdd}.xlsx");
    }
}

[ApiController]
[Route("api/dashboard")]
[Authorize(Policy = "dashboard.view")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class DashboardMetricsController(ReportService service) : ControllerBase
{
    [HttpGet]
    public Task<DashboardMetrics> Read(CancellationToken ct) => service.DashboardAsync(User.ToEmployeeSession(), ct);
}

