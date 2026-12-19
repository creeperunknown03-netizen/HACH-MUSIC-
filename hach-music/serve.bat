@echo off
cd /d "%~dp0"
powershell -NoProfile -Command ^
  "$listener = New-Object System.Net.HttpListener; ^
  $listener.Prefixes.Add('http://localhost:8080/'); ^
  $listener.Start(); ^
  Write-Host 'Server running at http://localhost:8080 - Press Ctrl+C to stop'; ^
  while ($listener.IsListening) { ^
    $context = $listener.GetContext(); ^
    $request = $context.Request; ^
    $response = $context.Response; ^
    $path = $request.Url.LocalPath.TrimStart('/'); ^
    if ($path -eq '') { $path = 'index.html' }; ^
    $fullPath = Join-Path (Get-Location) $path; ^
    if (Test-Path $fullPath) { ^
      $content = [IO.File]::ReadAllBytes($fullPath); ^
      $ext = [IO.Path]::GetExtension($path); ^
      $mime = @{'.html'='text/html'; '.css'='text/css'; '.js'='application/javascript'; '.svg'='image/svg+xml'; '.png'='image/png'; '.ico'='image/x-icon'}; ^
      $response.ContentType = $mime[$ext] ?? 'application/octet-stream'; ^
      $response.OutputStream.Write($content, 0, $content.Length) ^
    } else { ^
      $response.StatusCode = 404 ^
    }; ^
    $response.Close() ^
  }"
pause