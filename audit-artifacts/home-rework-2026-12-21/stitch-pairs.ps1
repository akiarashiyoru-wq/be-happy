# 将 sample-*.png 与 site-*.png 拼为「小样 | 现站」并排对照图
Add-Type -AssemblyName System.Drawing
$dir = 'E:\aws\be-happy\audit-artifacts\home-rework-2026-12-21'
$keys = @('ticker','hero','topics','rail','hot','footer','leftnav')
$font = New-Object System.Drawing.Font('Microsoft YaHei', 13, [System.Drawing.FontStyle]::Bold)
$brush = [System.Drawing.Brushes]::Black
foreach ($key in $keys) {
  $a = Join-Path $dir "sample-$key.png"
  $b = Join-Path $dir "site-$key.png"
  if (-not (Test-Path $a) -or -not (Test-Path $b)) { Write-Output "skip $key"; continue }
  $img1 = [System.Drawing.Image]::FromFile($a)
  $img2 = [System.Drawing.Image]::FromFile($b)
  $labelH = 28; $gap = 10
  $w = $img1.Width + $img2.Width + $gap
  $h = [Math]::Max($img1.Height, $img2.Height) + $labelH
  $bmp = New-Object System.Drawing.Bitmap($w, $h)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.Clear([System.Drawing.Color]::White)
  $g.DrawString('SAMPLE [xiaoYang]', $font, $brush, 4, 4)
  $g.DrawString('SITE [xianZhan]', $font, $brush, ($img1.Width + $gap + 4), 4)
  $g.DrawImage($img1, 0, $labelH)
  $g.DrawImage($img2, ($img1.Width + $gap), $labelH)
  $out = Join-Path $dir "pair-$key.png"
  $bmp.Save($out, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose(); $img1.Dispose(); $img2.Dispose()
  Write-Output "pair $key -> $out ($w x $h)"
}
