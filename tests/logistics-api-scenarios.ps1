$ErrorActionPreference = 'Stop'
$baseUrl = 'https://localhost:7171'
$imagePath = (Resolve-Path "$PSScriptRoot\..\public\images\noimage.png").Path

function Upload-LogisticsImage($path) {
  $json = curl.exe -k -sS -F "files=@$path" "$baseUrl/api/v1/admin/logistics/images"
  return ($json | ConvertFrom-Json).data[0]
}

function Get-Logistics($uid) {
  $json = curl.exe -k -sS "$baseUrl/api/v1/admin/logistics/$uid"
  return ($json | ConvertFrom-Json).data
}

function StringOrEmpty($value) {
  if ($null -eq $value) { return '' }
  return [string]$value
}

function Send-Json($method, $url, $payload) {
  $jsonBody = $payload | ConvertTo-Json -Depth 10 -Compress
  $tempJson = Join-Path $env:TEMP ("logistics-api-" + [Guid]::NewGuid().ToString() + '.json')
  try {
    [System.IO.File]::WriteAllText($tempJson, $jsonBody, [System.Text.UTF8Encoding]::new($false))
    $json = curl.exe -k -sS -X $method -H 'Content-Type: application/json' --data-binary "@$tempJson" $url
    return ($json | ConvertFrom-Json)
  } finally {
    Remove-Item $tempJson -Force -ErrorAction SilentlyContinue
  }
}

Write-Host 'Scenario 1: create logistics with two images'
$firstImage = Upload-LogisticsImage $imagePath
$secondImage = Upload-LogisticsImage $imagePath

$createPayload = @{
  logisticsType = 'E2E-TWO-IMAGES'
  householdUid = 'E2E-TEST'
  address = ''
  logisticsThingsName = '建立兩張圖片郵務'
  logisticsSender = 'API Scenario'
  isNotify = $false
  status = 'arrival'
  trackingNumber = 'E2E-TWO'
  note = 'scenario 1'
  arrivedAt = (Get-Date).ToUniversalTime().ToString('o')
  pickupDeadlineAt = (Get-Date).AddDays(7).ToUniversalTime().ToString('o')
  pics = @(
    @{ id = [int64]$firstImage.id; seqNumber = 1; fileName = $firstImage.fileName; type = $firstImage.type; picPath = $firstImage.picPath; picUrl = $firstImage.picUrl; isActive = $true },
    @{ id = [int64]$secondImage.id; seqNumber = 2; fileName = $secondImage.fileName; type = $secondImage.type; picPath = $secondImage.picPath; picUrl = $secondImage.picUrl; isActive = $true }
  )
}
$createResponse = Send-Json 'POST' "$baseUrl/api/v1/admin/logistics" $createPayload
$createResponse | ConvertTo-Json -Depth 10 | Write-Host
if ($createResponse.status -ge 400 -or $createResponse.success -eq $false) { throw 'Scenario 1 create API failed' }
$created = if ($createResponse.data -is [array]) { $createResponse.data[0] } elseif ($createResponse.data) { $createResponse.data } else { $createResponse }
$createdAfter = Get-Logistics $created.uid
Write-Host "Created uid=$($created.uid), pics=$(@($createdAfter.pics).Count), seq=$((@($createdAfter.pics) | ForEach-Object seqNumber) -join ',')"

Write-Host 'Scenario 2: find one-image logistics, add one image, update'
$listJson = curl.exe -k -sS "$baseUrl/api/v1/admin/logistics/list?status=%2A&type=%2A&keyword=%2A&page=1&pageSize=999"
$listResponse = $listJson | ConvertFrom-Json
$oneImage = @($listResponse.data | Where-Object { $_.pics -and $_.pics.Count -eq 1 } | Select-Object -First 1)
if (-not $oneImage) {
  $seedImage = Upload-LogisticsImage $imagePath
  $seedPayload = @{
    logisticsType = 'E2E-ONE-IMAGE-SEED'
    householdUid = 'E2E-TEST'
    address = ''
    logisticsThingsName = '一張圖片測試郵務'
    logisticsSender = 'API Scenario'
    isNotify = $false
    status = 'arrival'
    trackingNumber = 'E2E-ONE'
    note = 'scenario 2 seed'
    arrivedAt = (Get-Date).ToUniversalTime().ToString('o')
    pickupDeadlineAt = (Get-Date).AddDays(7).ToUniversalTime().ToString('o')
    pics = @(@{ id = [int64]$seedImage.id; seqNumber = 1; fileName = $seedImage.fileName; type = $seedImage.type; picPath = $seedImage.picPath; picUrl = $seedImage.picUrl; isActive = $true })
  }
  $seedResponse = Send-Json 'POST' "$baseUrl/api/v1/admin/logistics" $seedPayload
  $oneImage = @(if ($seedResponse.data) { $seedResponse.data } else { $seedResponse })
}

$newImage = Upload-LogisticsImage $imagePath
$existingPic = $oneImage.pics[0]
$existingSeq = if ($null -ne $existingPic.seqNumber) { [int]$existingPic.seqNumber } else { 1 }
$newSeq = $existingSeq + 1
$updatePayload = @{
  uid = $oneImage.uid
  logisticsType = StringOrEmpty $oneImage.logisticsType
  householdUid = StringOrEmpty $oneImage.householdUid
  address = StringOrEmpty $oneImage.address
  logisticsThingsName = StringOrEmpty $oneImage.logisticsThingsName
  logisticsSender = StringOrEmpty $oneImage.logisticsSender
  isNotify = $oneImage.isNotify
  status = $oneImage.status
  trackingNumber = StringOrEmpty $oneImage.trackingNumber
  note = StringOrEmpty $oneImage.note
  arrivedAt = $oneImage.arrivedAt
  pickupDeadlineAt = $oneImage.pickupDeadlineAt
  pics = @(
    @{ id = [int64]$existingPic.id; logisticUid = $existingPic.logisticUid; seqNumber = $existingSeq; fileName = $existingPic.fileName; type = $existingPic.type; picPath = $existingPic.picPath; picUrl = $existingPic.picUrl; isActive = $existingPic.isActive },
    @{ id = [int64]$newImage.id; seqNumber = $newSeq; fileName = $newImage.fileName; type = $newImage.type; picPath = $newImage.picPath; picUrl = $newImage.picUrl; isActive = $true }
  )
}
$updateResponse = Send-Json 'PATCH' "$baseUrl/api/v1/admin/logistics/$($oneImage.uid)" $updatePayload
$updateResponse | ConvertTo-Json -Depth 10 | Write-Host
if ($updateResponse.status -ge 400 -or $updateResponse.success -eq $false) { throw 'Scenario 2 update API failed' }
$updatedAfter = Get-Logistics $oneImage.uid
Write-Host "Updated uid=$($oneImage.uid), success=$($updateResponse.success), pics=$(@($updatedAfter.pics).Count), seq=$((@($updatedAfter.pics) | ForEach-Object seqNumber) -join ',')"
