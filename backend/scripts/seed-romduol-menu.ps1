#Requires -Version 7.0
[CmdletBinding()]
param(
    [PSCredential] $Credential,
    [ValidateRange(1, 65535)] [int] $Port = 5178,
    [switch] $ValidateOnly
)

$ErrorActionPreference = 'Stop'
$menu = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'romduol-menu.json') -Raw -Encoding utf8 |
    ConvertFrom-Json -AsHashtable

$optionLabels = @{
    'Toast' = 'នំប៉័ងអាំង'; 'Baguette' = 'នំប៉័ងបារាំង'; 'Vegetables' = 'បន្លែ'
    'Chicken' = 'សាច់មាន់'; 'Pork' = 'សាច់ជ្រូក'; 'Tofu' = 'តៅហ៊ូ'; 'Beef' = 'សាច់គោ'
    'Seafood' = 'គ្រឿងសមុទ្រ'; 'Fish' = 'ត្រី'; 'Shrimp' = 'បង្គា'; 'With fries' = 'ជាមួយដំឡូងបារាំងបំពង'
}

$choices = [ordered]@{
    bread = @{ name = 'Bread choice'; nameKh = 'ជ្រើសរើសនំប៉័ង'; prices = [ordered]@{ Toast = 0; Baguette = 0 } }
    protein50 = @{ name = 'Protein choice'; nameKh = 'ជ្រើសរើសសាច់ ឬតៅហ៊ូ'; prices = [ordered]@{ Chicken = 0; Pork = 0; Tofu = 0; Beef = 0.50; Seafood = 0.50 } }
    proteinFish50 = @{ name = 'Protein choice with fish'; nameKh = 'ជ្រើសរើសសាច់ ត្រី ឬតៅហ៊ូ'; prices = [ordered]@{ Chicken = 0; Pork = 0; Tofu = 0; Beef = 0.50; Fish = 0.50; Seafood = 0.50 } }
    vegetable50100 = @{ name = 'Vegetables or added protein'; nameKh = 'បន្លែ ឬបន្ថែមសាច់'; prices = [ordered]@{ Vegetables = 0; Chicken = 0.50; Pork = 0.50; Tofu = 0.50; Beef = 1; Seafood = 1 } }
    vegetable100150 = @{ name = 'Vegetables or added protein (large supplement)'; nameKh = 'បន្លែ ឬបន្ថែមសាច់'; prices = [ordered]@{ Vegetables = 0; Chicken = 1; Pork = 1; Tofu = 1; Beef = 1.50; Seafood = 1.50 } }
    freshRoll = @{ name = 'Fresh roll filling'; nameKh = 'ស្នូលណែមស្រស់'; prices = [ordered]@{ Vegetables = 0; Chicken = 1; Pork = 1; Shrimp = 1.50 } }
    lab = @{ name = 'Lab protein'; nameKh = 'ជ្រើសរើសសាច់សម្រាប់ឡាប'; prices = [ordered]@{ Chicken = 0; Pork = 0; Beef = 0.50; Fish = 0.50 } }
    salad = @{ name = 'Salad protein'; nameKh = 'ជ្រើសរើសសាច់សម្រាប់សាឡាត់'; prices = [ordered]@{ Chicken = 0; Pork = 0; Tofu = 0; Seafood = 0.50 } }
    amok = @{ name = 'Amok protein'; nameKh = 'ជ្រើសរើសសាច់សម្រាប់អាម៉ុក'; prices = [ordered]@{ Chicken = 0; Tofu = 0; Fish = 0.50; Seafood = 0.50 } }
    sourSoup = @{ name = 'Cambodian sour soup protein'; nameKh = 'ជ្រើសរើសសាច់សម្រាប់សម្លម្ជូរ'; prices = [ordered]@{ Chicken = 0; Beef = 0.50; Fish = 0.50; Seafood = 0.50 } }
    panang = @{ name = 'Panang curry protein'; nameKh = 'ជ្រើសរើសសាច់សម្រាប់ការីផាណាង'; prices = [ordered]@{ Chicken = 0; Tofu = 0; Beef = 0.50; Fish = 0.50 } }
    noodleSoup = @{ name = 'Vegetable noodle soup protein'; nameKh = 'ជ្រើសរើសសាច់សម្រាប់មីស៊ុបបន្លែ'; prices = [ordered]@{ Vegetables = 0; Chicken = 0.50; Pork = 0.50; Beef = 1; Seafood = 1 } }
    fries = @{ name = 'Burger side'; nameKh = 'ម្ហូបបន្ថែមសម្រាប់ប៊ឺហ្គឺ'; optional = $true; prices = [ordered]@{ 'With fries' = 1.50 } }
}

function Get-MenuSku([string] $Name) {
    'ROMDUOL-' + ($Name.ToUpperInvariant() -replace '[^A-Z0-9]+', '-').Trim('-')
}

$sectionNames = @{}
$skus = @{}
$assetDirectory = Join-Path $PSScriptRoot '../../frontend/public/images/products'
foreach ($section in $menu) {
    if (!$section.name -or $sectionNames.ContainsKey($section.name) -or
        $section.station -notin @('KITCHEN', 'BAR') -or !$section.items.Count) {
        throw "Invalid or duplicated menu section: $($section.name)"
    }
    $sectionNames[$section.name] = $true
    foreach ($item in $section.items) {
        $sku = Get-MenuSku $item.name
        if (!$item.name -or $sku.Length -gt 64 -or $skus.ContainsKey($sku) -or
            $item.price -le 0 -or [decimal]::Round([decimal] $item.price, 2) -ne [decimal] $item.price -or
            ($item.choice -and !$choices.Contains($item.choice))) {
            throw "Invalid or duplicated menu item: $($item.name)"
        }
        if ($item.photo -and ($item.photo -notmatch '^[a-z]+$' -or
            !(Test-Path -LiteralPath (Join-Path $assetDirectory "$($item.photo).webp") -PathType Leaf))) {
            throw "Missing local menu photo: $($item.photo)"
        }
        $skus[$sku] = $true
    }
}
if (!$skus.Count) { throw 'The menu has no products.' }
if ($ValidateOnly) {
    Write-Output "Validated $($skus.Count) items in $($sectionNames.Count) sections."
    return
}

$origin = "http://127.0.0.1:$Port"
$headers = @{}
function Invoke-LocalApi($Method, $Path, $Body) {
    $request = @{
        Uri = "$origin$Path"; Method = $Method; Headers = $headers
        NoProxy = $true; MaximumRedirection = 0; TimeoutSec = 20
    }
    if ($null -ne $Body) {
        $request.ContentType = 'application/json; charset=utf-8'
        $request.Body = ConvertTo-Json -InputObject $Body -Depth 8 -Compress
    }
    Invoke-RestMethod @request
}

function Get-RecordsBy($Path, $Key) {
    $lookup = @{}
    $page = 1
    do {
        $response = Invoke-LocalApi GET "${Path}?page=$page&pageSize=100"
        foreach ($record in $response.items) { $lookup[$record.$Key] = $record }
        $page++
    } while (($page - 1) * 100 -lt $response.total)
    $lookup
}

function Get-OrCreateRecord($Records, $Path, $Key, $Body) {
    $value = $Body[$Key]
    if (!$Records.ContainsKey($value)) {
        $Records[$value] = Invoke-LocalApi POST $Path $Body
    }
    $Records[$value]
}

$openApi = Invoke-LocalApi GET '/openapi/v1.json'
if (!$openApi.paths.'/api/products' -or !$openApi.paths.'/api/table-sessions/{id}/ordering-qr') {
    throw 'Start the local LuyPOS development API before loading the Romduol Eatery demo menu.'
}
if (!$Credential) { $Credential = Get-Credential -Message 'Local LuyPOS owner account' }
if (!$Credential) { throw 'A local owner account is required.' }
$login = Invoke-LocalApi POST '/api/auth/login' @{
    username = $Credential.UserName
    password = $Credential.GetNetworkCredential().Password
}
$headers.Authorization = "Bearer $($login.token)"

try {
    $stations = Get-RecordsBy '/api/stations' 'code'
    foreach ($code in 'KITCHEN', 'BAR') {
        if (!$stations[$code].isActive) { throw "Enable the $code station before loading the demo menu." }
    }

    $settings = Invoke-LocalApi GET '/api/settings'
    if ($settings.nameEn -ne 'Romduol Eatery' -or $settings.nameKh -ne 'ភោជនីយដ្ឋានរំដួល' -or $settings.currency -ne 'USD') {
        $settings.nameEn = 'Romduol Eatery'
        $settings.nameKh = 'ភោជនីយដ្ឋានរំដួល'
        $settings.currency = 'USD'
        $null = Invoke-LocalApi PUT '/api/settings' $settings
    }

    $groups = Get-RecordsBy '/api/modifiers' 'name'
    $choiceIds = @{}
    $groupOrder = 0
    foreach ($key in $choices.Keys) {
        $choice = $choices[$key]
        $options = @()
        foreach ($label in $choice.prices.Keys) {
            $options += @{
                name = $label; nameKh = $optionLabels[$label]
                additionalPrice = $choice.prices[$label]; displayOrder = $options.Count
            }
        }
        $group = Get-OrCreateRecord $groups '/api/modifiers' 'name' @{
            name = $choice.name; nameKh = $choice.nameKh; displayOrder = $groupOrder++
            minSelections = $(if ($choice.optional) { 0 } else { 1 })
            maxSelections = 1; options = $options
        }
        $choiceIds[$key] = $group.id
    }

    $categories = Get-RecordsBy '/api/categories' 'name'
    $products = @{}
    foreach ($product in (Invoke-LocalApi GET '/api/products')) { $products[$product.sku] = $product }
    $productOrder = 0
    for ($index = 0; $index -lt $menu.Count; $index++) {
        $section = $menu[$index]
        $category = Get-OrCreateRecord $categories '/api/categories' 'name' @{
            name = $section.name; nameKh = $section.nameKh; displayOrder = $index
        }
        $type = if ($section.station -eq 'BAR') { 'DRINK' } else { 'FOOD' }
        foreach ($item in $section.items) {
            $image = if ($item.photo) { "/images/products/$($item.photo).webp" }
            $modifiers = @()
            if ($item.choice) { $modifiers += $choiceIds[$item.choice] }
            $null = Get-OrCreateRecord $products '/api/products' 'sku' @{
                sku = Get-MenuSku $item.name
                name = $item.name; unitPrice = $item.price; quantityOnHand = 0; reorderLevel = 0
                catalog = @{
                    categoryId = $category.id; stationId = $stations[$section.station].id
                    imageUrl = $image; productType = $type; stockTrackingMode = 'NONE'
                    displayOrder = $productOrder++; modifierGroupIds = $modifiers
                }
            }
        }
    }

    $areas = Get-RecordsBy '/api/dining-areas' 'name'
    $tables = Get-RecordsBy '/api/tables' 'number'
    $diningRooms = @(
        @{ name = 'Dining Room'; nameKh = 'សាលទទួលទានអាហារ'; prefix = 'D'; displayOrder = 0 }
        @{ name = 'Terrace'; nameKh = 'រានហាល'; prefix = 'T'; displayOrder = 1 }
    )
    foreach ($room in $diningRooms) {
        $area = Get-OrCreateRecord $areas '/api/dining-areas' 'name' @{
            name = $room.name; nameKh = $room.nameKh; displayOrder = $room.displayOrder
        }
        for ($number = 1; $number -le 3; $number++) {
            $name = '{0}{1:D2}' -f $room.prefix, $number
            $null = Get-OrCreateRecord $tables '/api/tables' 'number' @{
                number = $name; displayName = $name; diningAreaId = $area.id
                seatCapacity = $(if ($number -eq 1) { 2 } else { 4 })
            }
        }
    }

    Write-Output "Romduol Eatery demo menu is ready. $($skus.Count) items, $($sectionNames.Count) sections and six sample tables."
} finally {
    try { $null = Invoke-LocalApi POST '/api/auth/logout' }
    catch { Write-Verbose 'Could not close the local import session.' }
}
