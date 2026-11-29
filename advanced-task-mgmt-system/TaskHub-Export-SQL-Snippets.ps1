# TaskHub SQL Snippet Export
# Read-only: lists snippets and downloads their SQL content.
# This script does NOT execute SQL or modify the Supabase database.

$ErrorActionPreference = "Stop"
$ProjectRef = "undvrshxcqtzpnoymvdi"
$ExpectedCount = 76
$ApiBase = "https://api.supabase.com/v1"

$ProjectRoot = (Get-Location).Path
$SupabaseFolder = Join-Path $ProjectRoot "supabase"

if (-not (Test-Path $SupabaseFolder -PathType Container)) {
    throw "The current folder does not contain a 'supabase' folder. Open PowerShell in the TaskHub project root."
}

$Timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
$OutputFolder = Join-Path $SupabaseFolder "snippets-archive-$Timestamp"
$SqlFolder = Join-Path $OutputFolder "sql"
New-Item -ItemType Directory -Path $SqlFolder -Force | Out-Null

Write-Host ""
Write-Host "TaskHub SQL snippet export" -ForegroundColor Cyan
Write-Host "Read-only export. No SQL will be executed."
Write-Host "Copy the saved Supabase token in Notepad first."
[void](Read-Host "After copying the token, press Enter here")
$Token = Get-Clipboard -Raw
$Token = [string]$Token
# Remove whitespace/control characters from the clipboard value.
$Token = $Token -replace '[\x00-\x20\x7F]', ''

if ([string]::IsNullOrWhiteSpace($Token)) {
    throw "The clipboard is empty. Copy the token in Notepad, then run the script again."
}

$Headers = @{
        Authorization = "Bearer $Token"
        Accept = "application/json"
    }

    $AllSnippets = @()
    $Cursor = $null
    $PageNumber = 0

    do {
        $PageNumber++
        $Url = "$ApiBase/snippets?project_ref=$ProjectRef&limit=100"
        if (-not [string]::IsNullOrWhiteSpace($Cursor)) {
            $Url += "&cursor=$([uri]::EscapeDataString($Cursor))"
        }

        Write-Host "Retrieving snippet list page $PageNumber..."
        $Page = Invoke-RestMethod -Method Get -Uri $Url -Headers $Headers

        if ($null -ne $Page.data) {
            $AllSnippets += @($Page.data)
        }

        $Cursor = $Page.cursor
    } while (-not [string]::IsNullOrWhiteSpace([string]$Cursor))

    $UniqueSnippets = @($AllSnippets | Group-Object id | ForEach-Object { $_.Group[0] })

    if ($UniqueSnippets.Count -eq 0) {
        throw "The API returned zero snippets. Check token access and project access. No SQL files were downloaded."
    }

    $Manifest = New-Object System.Collections.ArrayList
    $Failures = New-Object System.Collections.ArrayList

    Write-Host ""
    Write-Host "Found $($UniqueSnippets.Count) snippet(s). Downloading SQL..." -ForegroundColor Cyan

    for ($i = 0; $i -lt $UniqueSnippets.Count; $i++) {
        $Snippet = $UniqueSnippets[$i]
        $SafeName = ([string]$Snippet.name -replace '[\\/:*?"<>|]', '_').Trim()
        if ([string]::IsNullOrWhiteSpace($SafeName)) {
            $SafeName = "unnamed-snippet"
        }
        if ($SafeName.Length -gt 90) {
            $SafeName = $SafeName.Substring(0, 90)
        }

        $SnippetId = [string]$Snippet.id
        $ShortId = $SnippetId.Substring(0, [Math]::Min(8, $SnippetId.Length))
        $FileName = "{0:D2}_{1}_{2}.sql" -f ($i + 1), $SafeName, $ShortId
        $FilePath = Join-Path $SqlFolder $FileName

        try {
            $DetailUrl = "$ApiBase/snippets/$([uri]::EscapeDataString($SnippetId))"
            $Detail = Invoke-RestMethod -Method Get -Uri $DetailUrl -Headers $Headers

            if ($null -eq $Detail.content -or $null -eq $Detail.content.sql) {
                throw "The response did not contain content.sql."
            }

            [System.IO.File]::WriteAllText(
                $FilePath,
                [string]$Detail.content.sql,
                (New-Object System.Text.UTF8Encoding($false))
            )

            [void]$Manifest.Add([pscustomobject]@{
                Number = $i + 1
                Name = $Snippet.name
                Id = $Snippet.id
                Visibility = $Snippet.visibility
                InsertedAt = $Snippet.inserted_at
                UpdatedAt = $Snippet.updated_at
                File = "sql/$FileName"
                DownloadStatus = "Downloaded"
            })

            Write-Host ("[{0}/{1}] Downloaded: {2}" -f ($i + 1), $UniqueSnippets.Count, $Snippet.name)
        }
        catch {
            [void]$Failures.Add([pscustomobject]@{
                Name = $Snippet.name
                Id = $Snippet.id
                Error = $_.Exception.Message
            })

            [void]$Manifest.Add([pscustomobject]@{
                Number = $i + 1
                Name = $Snippet.name
                Id = $Snippet.id
                Visibility = $Snippet.visibility
                InsertedAt = $Snippet.inserted_at
                UpdatedAt = $Snippet.updated_at
                File = ""
                DownloadStatus = "FAILED"
            })

            Write-Warning ("Failed: {0} - {1}" -f $Snippet.name, $_.Exception.Message)
        }

        Start-Sleep -Milliseconds 150
    }

    $Manifest | Export-Csv -Path (Join-Path $OutputFolder "manifest.csv") -NoTypeInformation -Encoding UTF8
    $AllSnippets | ConvertTo-Json -Depth 20 | Set-Content -Path (Join-Path $OutputFolder "snippet-metadata.json") -Encoding UTF8

    if ($Failures.Count -gt 0) {
        $Failures | Export-Csv -Path (Join-Path $OutputFolder "download-failures.csv") -NoTypeInformation -Encoding UTF8
    }

    $DownloadedCount = @($Manifest | Where-Object { $_.DownloadStatus -eq "Downloaded" }).Count
    $Summary = @"
TaskHub SQL snippet export
Exported: $(Get-Date -Format "yyyy-MM-dd HH:mm:ss")
Project ref: $ProjectRef
Expected snippet count: $ExpectedCount
Snippets listed by API: $($UniqueSnippets.Count)
SQL files downloaded: $DownloadedCount
Download failures: $($Failures.Count)

This archive was retrieved using read-only API requests.
No SQL statements were executed and no database objects were changed.
"@

    Set-Content -Path (Join-Path $OutputFolder "EXPORT-SUMMARY.txt") -Value $Summary -Encoding UTF8

    Write-Host ""
    Write-Host "Export finished." -ForegroundColor Cyan
    Write-Host "Listed: $($UniqueSnippets.Count) / expected $ExpectedCount"
    Write-Host "Downloaded: $DownloadedCount"
    Write-Host "Failed: $($Failures.Count)"
    Write-Host "Archive: $OutputFolder"

    if ($UniqueSnippets.Count -ne $ExpectedCount -or $Failures.Count -gt 0) {
        Write-Warning "The export is not verified as complete. Keep this archive and share the summary and failure details."
    }
    else {
        Write-Host "All 76 snippets were listed and downloaded." -ForegroundColor Green
    }

