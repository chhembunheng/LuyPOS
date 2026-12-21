#Requires -Version 7.0
[CmdletBinding()]
param(
    [PSCredential] $Credential,
    [ValidateRange(1, 65535)] [int] $Port = 5178
)

$ErrorActionPreference = 'Stop'
$origin = "http://127.0.0.1:$Port"
$headers = @{}

function Invoke-LocalApi($Method, $Path, $Body) {
    $request = @{
        Uri = "$origin$Path"
        Method = $Method
        Headers = $headers
        NoProxy = $true
        MaximumRedirection = 0
        TimeoutSec = 20
    }
    if ($null -ne $Body) {
        $request.ContentType = 'application/json; charset=utf-8'
        $request.Body = ConvertTo-Json -InputObject $Body -Depth 8 -Compress
    }
    Invoke-RestMethod @request
}

function Get-OrCreateDemoRecord($Path, $Key, $Body, $ListPath) {
    if (!$ListPath) {
        $search = [Uri]::EscapeDataString($Body[$Key])
        $ListPath = "${Path}?search=$search&pageSize=100"
    }
    $records = Invoke-LocalApi GET $ListPath
    if ($records -is [pscustomobject] -and $records.PSObject.Properties['items']) {
        $records = $records.items
    }
    foreach ($record in $records) {
        if ($record.$Key -eq $Body[$Key]) { return $record }
    }
    Invoke-LocalApi POST $Path $Body
}

# LuyPOS exposes OpenAPI only in Development. Check it before sending credentials.
$openApi = Invoke-LocalApi GET '/openapi/v1.json'
if (!$openApi.paths.'/api/products' -or !$openApi.paths.'/api/purchases') {
    throw 'Start the local LuyPOS development API before loading demo data.'
}
if (!$Credential) { $Credential = Get-Credential -Message 'Local LuyPOS owner account' }
if (!$Credential) { throw 'A local owner account is required.' }

$login = Invoke-LocalApi POST '/api/auth/login' @{
    username = $Credential.UserName
    password = $Credential.GetNetworkCredential().Password
}
$headers.Authorization = "Bearer $($login.token)"

try {
    $stations = @{}
    foreach ($station in (Invoke-LocalApi GET '/api/stations?active=true&pageSize=100').items) {
        $stations[$station.code] = $station.id
    }
    foreach ($code in 'KITCHEN', 'BAR', 'DESSERT') {
        if (!$stations[$code]) { throw "Enable the $code station before loading demo data." }
    }

    $categories = @{}
    $categoryData = @(
        @{ key = 'mains'; name = 'Demo Mains'; nameKh = 'ម្ហូបចម្បង'; displayOrder = 10 }
        @{ key = 'sides'; name = 'Demo Sides'; nameKh = 'ម្ហូបបន្ថែម'; displayOrder = 20 }
        @{ key = 'drinks'; name = 'Demo Drinks'; nameKh = 'ភេសជ្ជៈ'; displayOrder = 30 }
        @{ key = 'desserts'; name = 'Demo Desserts'; nameKh = 'បង្អែម'; displayOrder = 40 }
    )
    foreach ($category in $categoryData) {
        $categories[$category.key] = Get-OrCreateDemoRecord '/api/categories' 'name' @{
            name = $category.name; nameKh = $category.nameKh; displayOrder = $category.displayOrder
        }
    }

    $sweetness = Get-OrCreateDemoRecord '/api/modifiers' 'name' @{
        name = 'Demo Sweetness'; nameKh = 'កម្រិតផ្អែម'; minSelections = 1; maxSelections = 1; displayOrder = 10
        options = @(
            @{ name = 'No sugar'; nameKh = 'គ្មានស្ករ'; additionalPrice = 0; displayOrder = 0 }
            @{ name = 'Half sugar'; nameKh = 'ផ្អែមតិច'; additionalPrice = 0; displayOrder = 1 }
            @{ name = 'Regular sugar'; nameKh = 'ផ្អែមធម្មតា'; additionalPrice = 0; displayOrder = 2 }
        )
    }
    $extras = Get-OrCreateDemoRecord '/api/modifiers' 'name' @{
        name = 'Demo Extras'; nameKh = 'គ្រឿងបន្ថែម'; minSelections = 0; maxSelections = 2; displayOrder = 20
        options = @(
            @{ name = 'Fried egg'; nameKh = 'ស៊ុតចៀន'; additionalPrice = 0.75; displayOrder = 0 }
            @{ name = 'Extra rice'; nameKh = 'បាយបន្ថែម'; additionalPrice = 0.50; displayOrder = 1 }
        )
    }

    $menu = @(
        @{ code = 'LOKLAK'; name = 'Beef Lok Lak'; kh = 'ឡុកឡាក់សាច់គោ'; group = 'mains'; price = 6.50; minutes = 12; modifiers = @($extras.id); featured = $true }
        @{ code = 'AMOK'; name = 'Fish Amok'; kh = 'អាម៉ុកត្រី'; group = 'mains'; price = 6.75; minutes = 15 }
        @{ code = 'FRIEDRICE'; name = 'Chicken Fried Rice'; kh = 'បាយឆាសាច់មាន់'; group = 'mains'; price = 4.50; minutes = 8; modifiers = @($extras.id) }
        @{ code = 'NOODLES'; name = 'Vegetable Stir-fried Noodles'; kh = 'មីឆាបន្លែ'; group = 'mains'; price = 4.25; minutes = 8 }
        @{ code = 'ROLLS'; name = 'Crispy Spring Rolls'; kh = 'ណែមចៀន'; group = 'sides'; price = 2.75; minutes = 6 }
        @{ code = 'RICE'; name = 'Steamed Jasmine Rice'; kh = 'បាយស'; group = 'sides'; price = 1.00; minutes = 2 }
        @{ code = 'COFFEE'; name = 'Cambodian Iced Coffee'; kh = 'កាហ្វេទឹកកក'; group = 'drinks'; price = 2.50; minutes = 4; modifiers = @($sweetness.id); featured = $true }
        @{ code = 'LIMESODA'; name = 'Fresh Lime Soda'; kh = 'សូដាក្រូចឆ្មារ'; group = 'drinks'; price = 2.25; minutes = 3; modifiers = @($sweetness.id) }
        @{ code = 'WATER'; name = 'Bottled Water'; kh = 'ទឹកបរិសុទ្ធ'; group = 'drinks'; price = 0.75; minutes = 1; cost = 0.22; quantity = 36; reorder = 10 }
        @{ code = 'COCONUT'; name = 'Fresh Coconut'; kh = 'ដូងស្រស់'; group = 'drinks'; price = 2.75; minutes = 2; cost = 0.95; quantity = 3; reorder = 5 }
        @{ code = 'MANGORICE'; name = 'Mango Sticky Rice'; kh = 'បាយដំណើបស្វាយ'; group = 'desserts'; price = 3.50; minutes = 5; featured = $true }
        @{ code = 'ICECREAM'; name = 'Coconut Ice Cream'; kh = 'ការ៉េមដូង'; group = 'desserts'; price = 2.50; minutes = 2; cost = 0.80; quantity = 0; reorder = 4 }
    )
    $products = @{}
    for ($index = 0; $index -lt $menu.Count; $index++) {
        $item = $menu[$index]
        $station = switch ($item.group) { 'drinks' { 'BAR' } 'desserts' { 'DESSERT' } default { 'KITCHEN' } }
        $type = if ($item.group -eq 'drinks') { 'DRINK' } else { 'FOOD' }
        $tracking = if ($item.ContainsKey('quantity')) { 'DIRECT' } else { 'NONE' }
        $sku = "DEMO-$($item.code)"
        $imageUrl = "/images/products/$($item.code.ToLowerInvariant()).webp"
        $product = Get-OrCreateDemoRecord '/api/products' 'sku' @{
            sku = $sku; name = $item.name; unitPrice = $item.price; costPrice = $item.cost
            quantityOnHand = $item.quantity ?? 0; reorderLevel = $item.reorder ?? 0
            catalog = @{
                categoryId = $categories[$item.group].id; stationId = $stations[$station]; nameKh = $item.kh
                imageUrl = $imageUrl; productType = $type; stockTrackingMode = $tracking; preparationMinutes = $item.minutes
                displayOrder = $index; isFeatured = [bool] $item.featured; modifierGroupIds = $item.modifiers ?? @()
            }
        } -ListPath "/api/products/page?search=$sku&pageSize=100"

        if ([string]::IsNullOrWhiteSpace($product.catalog.imageUrl)) {
            $product.catalog.imageUrl = $imageUrl
            $product = Invoke-LocalApi PUT "/api/products/$($product.id)" @{
                sku = $product.sku; name = $product.name; description = $product.description
                unitPrice = $product.unitPrice; reorderLevel = $product.reorderLevel; isActive = $product.isActive
                catalog = $product.catalog
            }
        }
        $products[$item.code] = $product
    }

    foreach ($code in 'COFFEE', 'LIMESODA') {
        $product = $products[$code]
        $path = "/api/variants/$($product.id)"
        $null = Get-OrCreateDemoRecord $path 'sku' @{
            sku = 'DEMO-LARGE'; name = 'Large'; nameKh = 'ធំ'; unitPrice = $product.unitPrice + 0.75; displayOrder = 1
        } -ListPath $path
    }

    $areas = @(
        @{ name = 'Demo Main Hall'; nameKh = 'សាលធំ'; displayOrder = 10; prefix = 'M'; seats = @(2, 4, 4, 6, 8) }
        @{ name = 'Demo Terrace'; nameKh = 'រានហាល'; displayOrder = 20; prefix = 'T'; seats = @(2, 4, 6) }
    )
    foreach ($area in $areas) {
        $record = Get-OrCreateDemoRecord '/api/dining-areas' 'name' @{
            name = $area.name; nameKh = $area.nameKh; displayOrder = $area.displayOrder
        }
        for ($index = 0; $index -lt $area.seats.Count; $index++) {
            $number = 'DEMO-{0}{1:D2}' -f $area.prefix, ($index + 1)
            $null = Get-OrCreateDemoRecord '/api/tables' 'number' @{
                number = $number; displayName = $number; diningAreaId = $record.id; seatCapacity = $area.seats[$index]
            }
        }
    }

    $supplierData = @(
        @{ code = 'DEMO-BEVERAGE'; name = 'Demo Riverside Beverages'; email = 'beverages@example.test'; item = 'WATER'; quantity = 24; cost = 0.20; receive = $true }
        @{ code = 'DEMO-PRODUCE'; name = 'Demo Morning Market Produce'; email = 'produce@example.test'; item = 'COCONUT'; quantity = 12; cost = 0.90; receive = $false }
    )
    foreach ($source in $supplierData) {
        $supplier = Get-OrCreateDemoRecord '/api/suppliers' 'code' @{
            code = $source.code; name = $source.name; email = $source.email
        }
        $reference = "$($source.code)-01"
        $purchase = Get-OrCreateDemoRecord '/api/purchases' 'reference' @{
            requestKey = [Guid]::NewGuid(); supplierId = $supplier.id; reference = $reference
            purchaseDate = Get-Date -Format 'yyyy-MM-dd'; notes = 'LuyPOS demo purchase'
            items = @(@{ productId = $products[$source.item].id; quantity = $source.quantity; unitCost = $source.cost })
        }
        if ($source.receive -and $purchase.status -eq 'DRAFT') {
            $path = "/api/purchases/$($purchase.id)"
            $draft = Invoke-LocalApi GET $path
            if ($draft.revision -eq 1 -and $draft.notes -eq 'LuyPOS demo purchase') {
                $null = Invoke-LocalApi POST "$path/receive" @{ revision = $draft.revision }
            }
        }
    }

    Write-Host 'Demo catalog, dining tables, inventory and purchases are available in LuyPOS.'
} finally {
    try { $null = Invoke-LocalApi POST '/api/auth/logout' }
    catch { Write-Verbose 'The demo loader could not close its login session.' }
}
