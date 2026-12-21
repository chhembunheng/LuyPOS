using LuyPOS.Api.Modules.Catalog.Application.Contracts;
using LuyPOS.Api.Modules.Catalog.Domain;
using LuyPOS.Api.Shared.Application;
using LuyPOS.Api.Shared.Domain;

namespace LuyPOS.Api.Modules.Catalog.Application;

public sealed class CatalogDefinitionService(ICatalogRepository repository)
{
    public async Task<CatalogPage<CategoryResponse>> CategoriesAsync(CatalogListQuery query, CancellationToken ct) =>
        Map(await repository.CategoriesAsync(query, ct), ToResponse);

    public async Task<CatalogPage<StationResponse>> StationsAsync(CatalogListQuery query, CancellationToken ct) =>
        Map(await repository.StationsAsync(query, ct), ToResponse);

    public async Task<CatalogPage<ModifierGroupResponse>> GroupsAsync(CatalogListQuery query, CancellationToken ct) =>
        Map(await repository.GroupsAsync(query, ct), ToResponse);

    public async Task<CategoryResponse> CategoryAsync(long id, CancellationToken ct) => ToResponse(await RequireCategoryAsync(id, ct));
    public async Task<StationResponse> StationAsync(long id, CancellationToken ct) => ToResponse(await RequireStationAsync(id, ct));
    public async Task<ModifierGroupResponse> GroupAsync(long id, CancellationToken ct) => ToResponse(await RequireGroupAsync(id, ct));

    public Task<CategoryResponse> SaveCategoryAsync(long? id, CategoryRequest request, CancellationToken ct) =>
        repository.WriteAsync(async () =>
        {
            var item = id.HasValue ? await RequireCategoryAsync(id.Value, ct) : new ProductCategory();
            SetLocalized(item, request.Name, request.NameKh, request.DisplayOrder, request.IsActive);
            item.NormalizedName = item.Name.ToUpperInvariant();
            if (await repository.CategoryNameExistsAsync(item.NormalizedName, item.Id, ct))
                throw new ConflictException("A category with that name already exists.");

            item.Description = CatalogRules.Optional(request.Description);
            if (!id.HasValue)
                repository.Add(item);

            await repository.SaveAsync(ct);
            return ToResponse(item);
        }, ct);

    public Task<StationResponse> SaveStationAsync(long? id, StationRequest request, CancellationToken ct) =>
        repository.WriteAsync(async () =>
        {
            var item = id.HasValue ? await RequireStationAsync(id.Value, ct) : new PreparationStation();
            SetLocalized(item, request.Name, request.NameKh, request.DisplayOrder, request.IsActive);
            item.Code = request.Code.ToUpperInvariant();
            item.Kind = CatalogRules.Parse<StationKind>(request.Kind, "preparation station type");
            if (await repository.StationCodeExistsAsync(item.Code, item.Id, ct))
                throw new ConflictException("A preparation station with that code already exists.");

            if (!id.HasValue)
                repository.Add(item);

            await repository.SaveAsync(ct);
            return ToResponse(item);
        }, ct);

    public Task<ModifierGroupResponse> SaveGroupAsync(long? id, ModifierGroupRequest request, CancellationToken ct) =>
        repository.WriteAsync(async () =>
        {
            ValidateOptions(request);
            var group = id.HasValue ? await RequireGroupAsync(id.Value, ct) : new ModifierGroup();
            SetLocalized(group, request.Name, request.NameKh, request.DisplayOrder, request.IsActive);
            group.NormalizedName = group.Name.ToUpperInvariant();
            if (await repository.GroupNameExistsAsync(group.NormalizedName, group.Id, ct))
                throw new ConflictException("A modifier group with that name already exists.");

            group.MinSelections = request.MinSelections;
            group.MaxSelections = request.MaxSelections;
            var existing = group.Options.Where(x => x.DeletedAt == null).ToDictionary(x => x.Id);
            foreach (var option in request.Options)
            {
                var entity = option.Id is { } optionId
                    ? existing.GetValueOrDefault(optionId) ?? throw new RequestValidationException(["A modifier option does not belong to this group."])
                    : new Modifier();
                SetLocalized(entity, option.Name, option.NameKh, option.DisplayOrder, option.IsActive);
                entity.AdditionalPrice = option.AdditionalPrice;
                if (option.Id is null)
                    group.Options.Add(entity);
            }

            var retained = request.Options.Select(x => x.Id).OfType<long>().ToHashSet();
            foreach (var removed in existing.Values.Where(x => !retained.Contains(x.Id)))
                removed.DeletedAt = DateTime.UtcNow;

            if (!id.HasValue)
                repository.Add(group);

            await repository.SaveAsync(ct);
            return ToResponse(group);
        }, ct);

    public Task RemoveCategoryAsync(long id, CancellationToken ct) => RemoveAsync(
        () => RequireCategoryAsync(id, ct), repository.CategoryInUseAsync, "category", ct);

    public Task RemoveStationAsync(long id, CancellationToken ct) => RemoveAsync(
        () => RequireStationAsync(id, ct), repository.StationInUseAsync, "preparation station", ct);

    public Task RemoveGroupAsync(long id, CancellationToken ct) => RemoveAsync(
        () => RequireGroupAsync(id, ct), repository.GroupInUseAsync, "modifier group", ct);

    public async Task<StationAssignments> AssignmentsAsync(long id, CancellationToken ct)
    {
        var station = await RequireStationAsync(id, ct);
        var members = MemberIds(station);
        return new StationAssignments(await repository.StationEmployeesAsync(members, ct), members);
    }

    public Task<StationAssignments> AssignAsync(long id, StationAssignmentRequest request, CancellationToken ct) =>
        repository.WriteAsync(async () =>
        {
            var station = await RequireStationAsync(id, ct);
            var members = MemberIds(station);
            var employees = await repository.StationEmployeesAsync(members, ct);
            var requested = request.EmployeeIds.ToHashSet();
            if (requested.Count != request.EmployeeIds.Length ||
                requested.Except(members).Except(employees.Where(x => x.Enabled).Select(x => x.Id)).Any())
                throw new RequestValidationException(["Choose distinct eligible staff members for this station."]);

            if (!station.IsActive && requested.Except(members).Any())
                throw new ConflictException("Activate the station before assigning employees.");

            foreach (var removed in station.Staff.Where(x => x.DeletedAt == null && !requested.Contains(x.UserId)))
                removed.DeletedAt = DateTime.UtcNow;
            foreach (var employeeId in requested.Except(members))
                station.Staff.Add(new StaffStation { UserId = employeeId });

            await repository.SaveAsync(ct);
            var updated = MemberIds(station);
            return new StationAssignments(await repository.StationEmployeesAsync(updated, ct), updated);
        }, ct);

    private static void ValidateOptions(ModifierGroupRequest request)
    {
        if (request.Options.Any(x => x is null || string.IsNullOrWhiteSpace(x.Name) || !CatalogRules.ValidMoney(x.AdditionalPrice)))
            throw new RequestValidationException(["Every modifier option needs a name and a nonnegative price with at most two decimal places."]);
        if (request.Options.Select(x => x.Name.Trim()).Distinct(StringComparer.OrdinalIgnoreCase).Count() != request.Options.Length ||
            request.Options.Select(x => x.Id).OfType<long>().GroupBy(x => x).Any(x => x.Count() > 1))
            throw new RequestValidationException(["Modifier option names and IDs must be unique in each group."]);

        CatalogRules.ValidateSelectionLimits(request.MinSelections, request.MaxSelections,
            request.Options.Count(x => x.IsActive), request.IsActive);
    }

    private Task RemoveAsync<T>(Func<Task<T>> find, Func<long, CancellationToken, Task<bool>> inUse, string label, CancellationToken ct)
        where T : AuditableEntity =>
        repository.WriteAsync(async () =>
        {
            var item = await find();
            if (await inUse(item.Id, ct))
                throw new ConflictException($"Remove this {label} from its products before deleting it.");

            item.DeletedAt = DateTime.UtcNow;
            await repository.SaveAsync(ct);
            return true;
        }, ct);

    private async Task<ProductCategory> RequireCategoryAsync(long id, CancellationToken ct) =>
        await repository.CategoryAsync(id, ct) ?? throw new NotFoundException("Category was not found.");

    private async Task<PreparationStation> RequireStationAsync(long id, CancellationToken ct) =>
        await repository.StationAsync(id, ct) ?? throw new NotFoundException("Preparation station was not found.");

    private async Task<ModifierGroup> RequireGroupAsync(long id, CancellationToken ct) =>
        await repository.GroupAsync(id, ct) ?? throw new NotFoundException("Modifier group was not found.");

    internal static void SetLocalized(LocalizedCatalogItem item, string name, string? nameKh, int order, bool active)
    {
        item.Name = name.Trim();
        item.NameKh = CatalogRules.Optional(nameKh);
        item.DisplayOrder = order;
        item.IsActive = active;
    }

    internal static CatalogPage<TResult> Map<T, TResult>(CatalogPage<T> source, Func<T, TResult> map) =>
        new(source.Items.Select(map).ToArray(), source.Page, source.PageSize, source.Total);

    private static long[] MemberIds(PreparationStation x) =>
        x.Staff.Where(link => link.DeletedAt == null).Select(link => link.UserId).Order().ToArray();

    private static CategoryResponse ToResponse(ProductCategory x) => new(x.Id, x.Name, x.NameKh, x.Description, x.DisplayOrder, x.IsActive);
    private static StationResponse ToResponse(PreparationStation x) => new(x.Id, x.Name, x.NameKh, x.Code, x.Kind.ToString(), x.DisplayOrder, x.IsActive);
    private static ModifierGroupResponse ToResponse(ModifierGroup x) => new(x.Id, x.Name, x.NameKh, x.MinSelections,
        x.MaxSelections, x.MinSelections > 0, x.DisplayOrder, x.IsActive, x.Options.Where(option => option.DeletedAt == null)
            .OrderBy(option => option.DisplayOrder).ThenBy(option => option.Id)
            .Select(option => new ModifierResponse(option.Id, option.Name, option.NameKh, option.AdditionalPrice, option.DisplayOrder, option.IsActive)).ToArray());
}
