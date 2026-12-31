param(
  [string]$SourcePath = "C:\Users\AYASCELL\Downloads\finallogoson-saydam.png",
  [string]$FallbackMaster = "C:\Users\AYASCELL\Documents\project\new-browser\docs\design\branding\ayascell-logo-master.png",
  [string]$BrandingDir = "C:\Users\AYASCELL\Documents\project\new-browser\desktop\changes\browser\branding\ayascell",
  [string]$MasterOut = "C:\Users\AYASCELL\Documents\project\new-browser\docs\design\branding\ayascell-logo-master.png"
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

Add-Type -AssemblyName System.Drawing

if (-not (Test-Path $SourcePath)) {
  if (Test-Path $FallbackMaster) {
    Write-Host "Source not found at $SourcePath; using fallback master $FallbackMaster"
    $SourcePath = $FallbackMaster
  } else {
    throw "Logo source not found: $SourcePath (and fallback missing: $FallbackMaster)"
  }
}

$contentDir = Join-Path $BrandingDir "content"
$masterDir = Split-Path -Parent $MasterOut
foreach ($dir in @($BrandingDir, $contentDir, $masterDir)) {
  if (-not (Test-Path $dir)) {
    New-Item -ItemType Directory -Path $dir -Force | Out-Null
  }
}

# Load and normalize to 32-bit ARGB so LockBits always returns predictable BGRA bytes.
$rawImg = [System.Drawing.Image]::FromFile($SourcePath)
$srcBmp = [System.Drawing.Bitmap]::new($rawImg.Width, $rawImg.Height, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$gNorm = [System.Drawing.Graphics]::FromImage($srcBmp)
$gNorm.CompositingMode = [System.Drawing.Drawing2D.CompositingMode]::SourceCopy
$gNorm.DrawImage($rawImg, 0, 0, $rawImg.Width, $rawImg.Height)
$gNorm.Dispose()
$rawImg.Dispose()

function Get-AlphaBoundingBox {
  param([System.Drawing.Bitmap]$Bitmap, [int]$Threshold = 12)
  $w = $Bitmap.Width
  $h = $Bitmap.Height
  $rect = [System.Drawing.Rectangle]::new(0, 0, $w, $h)
  $data = $Bitmap.LockBits($rect, [System.Drawing.Imaging.ImageLockMode]::ReadOnly, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  try {
    $stride = [Math]::Abs($data.Stride)
    $bytes = New-Object byte[] ($stride * $h)
    [System.Runtime.InteropServices.Marshal]::Copy($data.Scan0, $bytes, 0, $bytes.Length)
    $minX = $w; $minY = $h; $maxX = -1; $maxY = -1
    for ($y = 0; $y -lt $h; $y++) {
      $row = $y * $stride
      for ($x = 0; $x -lt $w; $x++) {
        if ($bytes[$row + ($x * 4) + 3] -gt $Threshold) {
          if ($x -lt $minX) { $minX = $x }
          if ($x -gt $maxX) { $maxX = $x }
          if ($y -lt $minY) { $minY = $y }
          if ($y -gt $maxY) { $maxY = $y }
        }
      }
    }
    if ($maxX -lt $minX -or $maxY -lt $minY) {
      return [System.Drawing.Rectangle]::new(0, 0, $w, $h)
    }
    return [System.Drawing.Rectangle]::new($minX, $minY, ($maxX - $minX + 1), ($maxY - $minY + 1))
  } finally {
    $Bitmap.UnlockBits($data)
  }
}

function Get-PadRatio {
  param([int]$Size)
  if ($Size -le 32) { return 0.035 }
  return 0.055
}

function Draw-PrivateBadge {
  param([System.Drawing.Graphics]$Graphics, [int]$Size)
  $badgeD = [float][Math]::Max(5.0, [Math]::Round($Size * 0.30, 2))
  $margin = [float][Math]::Max(0.5, $Size * 0.02)
  $bx = [float]($Size - $badgeD - $margin)
  $by = [float]($Size - $badgeD - $margin)

  $ringW = [float][Math]::Max(1.0, $Size * 0.04)
  $ringPen = [System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(245, 18, 18, 22), $ringW)
  $fillBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(255, 124, 58, 237))
  try {
    $Graphics.FillEllipse($fillBrush, $bx, $by, $badgeD, $badgeD)
    $Graphics.DrawEllipse($ringPen, $bx, $by, $badgeD, $badgeD)

    if ($Size -ge 32) {
      # Minimal crisp white crescent/mask mark inside the violet private badge.
      $whiteBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(255, 250, 250, 255))
      $cutBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(255, 124, 58, 237))
      try {
        $mx = $bx + ($badgeD * 0.23)
        $my = $by + ($badgeD * 0.21)
        $md = $badgeD * 0.56
        $Graphics.FillEllipse($whiteBrush, $mx, $my, $md, $md)
        $Graphics.FillEllipse($cutBrush, $mx + ($md * 0.28), $my - ($md * 0.14), $md * 0.88, $md * 0.88)
      } finally {
        $whiteBrush.Dispose()
        $cutBrush.Dispose()
      }
    }
  } finally {
    $ringPen.Dispose()
    $fillBrush.Dispose()
  }
}

function New-FittedBitmap {
  param(
    [System.Drawing.Bitmap]$Source,
    [System.Drawing.Rectangle]$CropRect,
    [int]$Size,
    [double]$PadRatio,
    [bool]$PrivateBadge = $false
  )

  $dst = [System.Drawing.Bitmap]::new($Size, $Size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($dst)
  $attrs = [System.Drawing.Imaging.ImageAttributes]::new()
  try {
    $g.Clear([System.Drawing.Color]::Transparent)
    $g.CompositingMode = [System.Drawing.Drawing2D.CompositingMode]::SourceOver
    $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $attrs.SetWrapMode([System.Drawing.Drawing2D.WrapMode]::TileFlipXY)

    $avail = [double]$Size * (1.0 - (2.0 * $PadRatio))
    $scale = [Math]::Min($avail / [double]$CropRect.Width, $avail / [double]$CropRect.Height)
    $dw = [float]($CropRect.Width * $scale)
    $dh = [float]($CropRect.Height * $scale)
    $ox = [float](($Size - $dw) / 2.0)
    $oy = [float](($Size - $dh) / 2.0)

    # Slight vertical optical nudge (-0.5% for triangle-shaped 'A' balance)
    $oy = [float]($oy - ($Size * 0.005))

    $dstRect = [System.Drawing.RectangleF]::new($ox, $oy, $dw, $dh)
    $destPts = @(
      [System.Drawing.PointF]::new($dstRect.Left, $dstRect.Top),
      [System.Drawing.PointF]::new($dstRect.Right, $dstRect.Top),
      [System.Drawing.PointF]::new($dstRect.Left, $dstRect.Bottom)
    )
    $g.DrawImage($Source, $destPts, $CropRect, [System.Drawing.GraphicsUnit]::Pixel, $attrs)

    if ($PrivateBadge) {
      Draw-PrivateBadge -Graphics $g -Size $Size
    }
    return $dst
  } finally {
    $attrs.Dispose()
    $g.Dispose()
  }
}

function Get-PngBytes {
  param([System.Drawing.Bitmap]$Bitmap)
  $ms = [System.IO.MemoryStream]::new()
  try {
    $Bitmap.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
    return ,$ms.ToArray()
  } finally {
    $ms.Dispose()
  }
}

function Get-IcoDibBytes {
  param([System.Drawing.Bitmap]$Bitmap)
  $w = $Bitmap.Width
  $h = $Bitmap.Height
  $rect = [System.Drawing.Rectangle]::new(0, 0, $w, $h)
  $data = $Bitmap.LockBits($rect, [System.Drawing.Imaging.ImageLockMode]::ReadOnly, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  try {
    $srcStride = [Math]::Abs($data.Stride)
    $srcBytes = New-Object byte[] ($srcStride * $h)
    [System.Runtime.InteropServices.Marshal]::Copy($data.Scan0, $srcBytes, 0, $srcBytes.Length)
  } finally {
    $Bitmap.UnlockBits($data)
  }

  $xorStride = $w * 4
  $xorSize = $xorStride * $h
  $andStride = [int]([Math]::Floor(($w + 31) / 32) * 4)
  $andSize = $andStride * $h

  $xorBytes = New-Object byte[] $xorSize
  $andBytes = New-Object byte[] $andSize

  # Bottom-up DIB rows (row 0 in ICO = bottom row of image)
  for ($y = 0; $y -lt $h; $y++) {
    $srcY = ($h - 1) - $y
    $srcRow = $srcY * $srcStride
    $xorRow = $y * $xorStride
    $andRow = $y * $andStride
    for ($x = 0; $x -lt $w; $x++) {
      $si = $srcRow + ($x * 4)
      $di = $xorRow + ($x * 4)
      $b = $srcBytes[$si]
      $g = $srcBytes[$si + 1]
      $r = $srcBytes[$si + 2]
      $a = $srcBytes[$si + 3]
      $xorBytes[$di] = $b
      $xorBytes[$di + 1] = $g
      $xorBytes[$di + 2] = $r
      $xorBytes[$di + 3] = $a
      if ($a -eq 0) {
        $byteIdx = $andRow + [int][Math]::Floor($x / 8)
        $bitIdx = 7 - ($x % 8)
        $andBytes[$byteIdx] = $andBytes[$byteIdx] -bor (1 -shl $bitIdx)
      }
    }
  }

  $ms = [System.IO.MemoryStream]::new()
  $bw = [System.IO.BinaryWriter]::new($ms)
  try {
    # BITMAPINFOHEADER (40 bytes)
    $bw.Write([uint32]40)
    $bw.Write([int32]$w)
    $bw.Write([int32]($h * 2))
    $bw.Write([uint16]1)
    $bw.Write([uint16]32)
    $bw.Write([uint32]0)
    $bw.Write([uint32]($xorSize + $andSize))
    $bw.Write([int32]0)
    $bw.Write([int32]0)
    $bw.Write([uint32]0)
    $bw.Write([uint32]0)
    $bw.Write($xorBytes)
    $bw.Write($andBytes)
    $bw.Flush()
    return ,$ms.ToArray()
  } finally {
    $bw.Dispose()
    $ms.Dispose()
  }
}

function Write-MultiResIco {
  param(
    [string]$Path,
    [int[]]$Sizes,
    [System.Drawing.Bitmap]$Source,
    [System.Drawing.Rectangle]$CropRect,
    [bool]$PrivateBadge = $false
  )
  $entries = @()
  foreach ($s in $Sizes) {
    $pad = Get-PadRatio -Size $s
    $bmp = New-FittedBitmap -Source $Source -CropRect $CropRect -Size $s -PadRatio $pad -PrivateBadge $PrivateBadge
    try {
      if ($s -ge 256) {
        [byte[]]$payload = Get-PngBytes -Bitmap $bmp
      } else {
        [byte[]]$payload = Get-IcoDibBytes -Bitmap $bmp
      }
      $entries += [PSCustomObject]@{
        Size = $s
        Bytes = $payload
      }
    } finally {
      $bmp.Dispose()
    }
  }

  $fs = [System.IO.File]::Open($Path, [System.IO.FileMode]::Create, [System.IO.FileAccess]::Write)
  $bw = [System.IO.BinaryWriter]::new($fs)
  try {
    # ICONDIR
    $bw.Write([uint16]0)
    $bw.Write([uint16]1)
    $bw.Write([uint16]$entries.Count)

    $offset = 6 + (16 * $entries.Count)
    foreach ($e in $entries) {
      $dim = if ($e.Size -ge 256) { [byte]0 } else { [byte]$e.Size }
      $bw.Write($dim)
      $bw.Write($dim)
      $bw.Write([byte]0)
      $bw.Write([byte]0)
      $bw.Write([uint16]1)
      $bw.Write([uint16]32)
      $bw.Write([uint32]$e.Bytes.Length)
      $bw.Write([uint32]$offset)
      $offset += $e.Bytes.Length
    }
    foreach ($e in $entries) {
      [byte[]]$payloadBytes = $e.Bytes
      $bw.Write($payloadBytes, 0, $payloadBytes.Length)
    }
    $bw.Flush()
  } finally {
    $bw.Dispose()
    $fs.Dispose()
  }
}

$cropRect = Get-AlphaBoundingBox -Bitmap $srcBmp -Threshold 12
Write-Host ("Source: {0} ({1}x{2}), AlphaBBox: ({3},{4}) {5}x{6}" -f $SourcePath, $srcBmp.Width, $srcBmp.Height, $cropRect.X, $cropRect.Y, $cropRect.Width, $cropRect.Height)

try {
  # Save compact trimmed 512x512 master inside docs/design/branding
  $masterBmp = New-FittedBitmap -Source $srcBmp -CropRect $cropRect -Size 512 -PadRatio 0.04
  $masterBmp.Save($MasterOut, [System.Drawing.Imaging.ImageFormat]::Png)
  $masterBmp.Dispose()

  # Default icon PNGs
  foreach ($s in @(16, 32, 48, 64, 128, 256)) {
    $b = New-FittedBitmap -Source $srcBmp -CropRect $cropRect -Size $s -PadRatio (Get-PadRatio -Size $s)
    $b.Save((Join-Path $BrandingDir "default$s.png"), [System.Drawing.Imaging.ImageFormat]::Png)
    $b.Dispose()
  }

  # Windows VisualElements Start tiles
  foreach ($s in @(70, 150)) {
    $bNorm = New-FittedBitmap -Source $srcBmp -CropRect $cropRect -Size $s -PadRatio 0.15
    $bNorm.Save((Join-Path $BrandingDir "VisualElements_$s.png"), [System.Drawing.Imaging.ImageFormat]::Png)
    $bNorm.Dispose()

    $bPriv = New-FittedBitmap -Source $srcBmp -CropRect $cropRect -Size $s -PadRatio 0.15 -PrivateBadge $true
    $bPriv.Save((Join-Path $BrandingDir "PrivateBrowsing_$s.png"), [System.Drawing.Imaging.ImageFormat]::Png)
    $bPriv.Dispose()
  }

  # Content branding PNGs
  $contentSpecs = @(
    @{ Name = "about.png"; Size = 210; Private = $false },
    @{ Name = "about-logo.png"; Size = 192; Private = $false },
    @{ Name = "about-logo@2x.png"; Size = 384; Private = $false },
    @{ Name = "about-logo-private.png"; Size = 192; Private = $true },
    @{ Name = "about-logo-private@2x.png"; Size = 384; Private = $true }
  )
  foreach ($spec in $contentSpecs) {
    $b = New-FittedBitmap -Source $srcBmp -CropRect $cropRect -Size $spec.Size -PadRatio 0.055 -PrivateBadge $spec.Private
    $b.Save((Join-Path $contentDir $spec.Name), [System.Drawing.Imaging.ImageFormat]::Png)
    $b.Dispose()
  }

  # Multi-res Windows ICOs (DIB for <=64, PNG for 256)
  $icoSizes = @(16, 20, 24, 32, 40, 48, 64, 256)
  foreach ($name in @("main-window.ico", "firefox.ico", "firefox64.ico", "document.ico", "document_pdf.ico", "newtab.ico", "newwindow.ico")) {
    Write-MultiResIco -Path (Join-Path $BrandingDir $name) -Sizes $icoSizes -Source $srcBmp -CropRect $cropRect -PrivateBadge $false
  }
  Write-MultiResIco -Path (Join-Path $BrandingDir "pbmode.ico") -Sizes $icoSizes -Source $srcBmp -CropRect $cropRect -PrivateBadge $true

  # Self-contained SVG wrapper embedding default256.png for legacy chrome://branding/content/about-logo.svg refs
  $png256Bytes = [System.IO.File]::ReadAllBytes((Join-Path $BrandingDir "default256.png"))
  $b64 = [Convert]::ToBase64String($png256Bytes)
  $svg = @"
<!-- This Source Code Form is subject to the terms of the Mozilla Public
   - License, v. 2.0. If a copy of the MPL was not distributed with this
   - file, You can obtain one at http://mozilla.org/MPL/2.0/. -->
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
  <image href="data:image/png;base64,$b64" width="256" height="256" />
</svg>
"@
  [System.IO.File]::WriteAllText((Join-Path $contentDir "about-logo.svg"), $svg, [System.Text.UTF8Encoding]::new($false))
} finally {
  $srcBmp.Dispose()
}

# Win32 LoadImageW self-test across taskbar/DPI sizes
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class WinIconProbe {
  [DllImport("user32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
  public static extern IntPtr LoadImageW(IntPtr hInst, string lpszName, uint uType, int cxDesired, int cyDesired, uint fuLoad);
  [DllImport("user32.dll", SetLastError = true)]
  public static extern bool DestroyIcon(IntPtr hIcon);
}
"@

foreach ($icoName in @("main-window.ico", "pbmode.ico")) {
  $icoPath = Join-Path $BrandingDir $icoName
  foreach ($testSize in @(16, 24, 32, 48, 64, 256)) {
    $h = [WinIconProbe]::LoadImageW([IntPtr]::Zero, $icoPath, 1, $testSize, $testSize, 0x0010)
    if ($h -eq [IntPtr]::Zero) {
      $err = [Runtime.InteropServices.Marshal]::GetLastWin32Error()
      throw "Win32 LoadImageW FAILED for $icoName at ${testSize}x${testSize} (error=$err)"
    }
    [void][WinIconProbe]::DestroyIcon($h)
  }
  $len = (Get-Item $icoPath).Length
  Write-Host ("OK LoadImageW verified {0} ({1} bytes) at 16,24,32,48,64,256" -f $icoName, $len)
}

Write-Host "ALL AYASCELL BRANDING ASSETS GENERATED SUCCESSFULLY."
