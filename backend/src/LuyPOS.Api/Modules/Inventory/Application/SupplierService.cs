using LuyPOS.Api.Modules.Catalog.Application;
using LuyPOS.Api.Modules.Catalog.Domain;
using LuyPOS.Api.Modules.Inventory.Domain;
using LuyPOS.Api.Shared.Application;
using LuyPOS.Api.Shared.Domain;

namespace LuyPOS.Api.Modules.Inventory.Application;

public sealed class SupplierService(ICatalogRepository transaction, IInventoryRepository repository)
{
    public Task<InventoryPage<SupplierView>> ListAsync(SupplierQuery query, CancellationToken ct) => repository.SuppliersAsync(query, ct);

    public async Task<SupplierView> GetAsync(long id, CancellationToken ct) => View(await FindAsync(id, ct));

    public Task<SupplierView> SaveAsync(long? id, SupplierRequest request, long employeeId, CancellationToken ct) =>
        transaction.WriteAsync(async () =>
        {
            var supplier = id is { } key ? await FindAsync(key, ct) : new Supplier();
            var code = request.Code.Trim().ToUpperInvariant();
            if (string.IsNullOrWhiteSpace(request.Name))
                throw new RequestValidationException(["Enter the supplier name."]);
            if (await repository.SupplierCodeInUseAsync(code, supplier.Id, ct))
                throw new ConflictException("This supplier code already exists.");
            if (supplier.Id != 0 && supplier.IsActive && !request.IsActive)
                throw new ConflictException("Use the archive action to make an active supplier inactive.");
            supplier.Code = code;
            supplier.Name = request.Name.Trim();
            supplier.Contact = CatalogRules.Optional(request.Contact);
            supplier.Email = CatalogRules.Optional(request.Email);
            supplier.Phone = CatalogRules.Optional(request.Phone);
            supplier.Address = CatalogRules.Optional(request.Address);
            supplier.IsActive = request.IsActive;
            if (!id.HasValue) repository.Add(supplier);
            await transaction.SaveAsync(ct);
            repository.Audit(employeeId, id.HasValue ? "supplier.update" : "supplier.create", "supplier_id", supplier.Id);
            await transaction.SaveAsync(ct);
            return View(supplier);
        }, ct);

    public Task<bool> ArchiveAsync(long id, long employeeId, CancellationToken ct) =>
        transaction.WriteAsync(async () =>
        {
            var supplier = await FindAsync(id, ct);
            if (!supplier.IsActive) return false;
            if (await repository.SupplierHasDraftsAsync(id, ct))
                throw new ConflictException("Receive or cancel this supplier's draft purchases before archiving it.");
            supplier.IsActive = false;
            repository.Audit(employeeId, "supplier.archive", "supplier_id", supplier.Id);
            await transaction.SaveAsync(ct);
            return true;
        }, ct);

    private async Task<Supplier> FindAsync(long id, CancellationToken ct) =>
        await repository.SupplierAsync(id, ct) ?? throw new NotFoundException("Supplier was not found.");

    private static SupplierView View(Supplier x) => new(x.Id, x.Code, x.Name, x.Contact, x.Email, x.Phone, x.Address, x.IsActive);
}

