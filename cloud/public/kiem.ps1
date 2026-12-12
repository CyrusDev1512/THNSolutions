# THN Automation: đối chiếu số trên màn Báo cáo chi phí với nguồn thật (Facebook Ads, Google Ads, POS Pancake).
# Chạy trên máy bất kỳ:  irm https://thn-automation.thn-cloud.workers.dev/kiem.ps1 -UserAgent THN | iex
# Máy này không giữ khóa nào: Worker THN hỏi thẳng từng nguồn ngay lúc chạy (chỉ đọc) rồi trả về cạnh số THN đang lưu.
$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch {}
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$Base = if ($env:THN_URL) { $env:THN_URL.TrimEnd('/') } else { 'https://thn-automation.thn-cloud.workers.dev' }
$VI = [Globalization.CultureInfo]::GetCultureInfo('vi-VN')
function N($x) { [string]::Format($VI, '{0:N0}', [double]$x) }
function Pad($s, $w) { $s = [string]$s; if ($s.Length -ge $w) { $s } else { $s + (' ' * ($w - $s.Length)) } }
function PadL($s, $w) { $s = [string]$s; if ($s.Length -ge $w) { $s } else { (' ' * ($w - $s.Length)) + $s } }
function HM($iso) { if (-not $iso) { return '--:--' }; ([DateTimeOffset]::Parse($iso, [Globalization.CultureInfo]::InvariantCulture)).ToOffset([TimeSpan]::FromHours(7)).ToString('HH:mm') }
function DM($d) { $d.Substring(8, 2) + '/' + $d.Substring(5, 2) }

Write-Host ''
Write-Host 'THN Automation · đối chiếu Báo cáo chi phí với nguồn thật' -ForegroundColor Cyan
$sec = Read-Host 'Mã truy cập THN' -AsSecureString
$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
$code = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr); [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
$H = @{ 'x-access-code' = $code }
function Ask($q) { Invoke-RestMethod -Uri "$Base/api/kiem?$q" -Headers $H -UserAgent 'THN-kiem/1.0' -UseBasicParsing -TimeoutSec 120 }

try { $plan = Ask 'step=plan' } catch { Write-Host 'Không vào được: sai mã truy cập hoặc mất mạng.' -ForegroundColor Red; return }
$days = @($plan.days)
$start = [DateTimeOffset]::Parse($plan.now, [Globalization.CultureInfo]::InvariantCulture).ToOffset([TimeSpan]::FromHours(7))
Write-Host ('Máy chủ THN : ' + ([Uri]$Base).Host)
Write-Host ('Chạy lúc    : ' + $start.ToString('dd/MM/yyyy HH:mm:ss') + ' (giờ Việt Nam)')
Write-Host 'Hỏi thẳng   : graph.facebook.com v26.0 · googleads.googleapis.com v26 · pos.pages.fm (chỉ đọc)'
Write-Host ''

# 1. Chi phí quảng cáo: từng tài khoản, cả hai ngày trong một lần hỏi.
$acc = @($plan.accounts)
foreach ($pf in @('facebook', 'google')) {
  $list = @($acc | Where-Object { $_.platform -eq $pf })
  for ($i = 0; $i -lt $list.Count; $i += 20) {
    $to = [Math]::Min($i + 20, $list.Count)
    Write-Host ("  Hỏi {0}: tài khoản {1}-{2}/{3}…" -f ($(if ($pf -eq 'facebook') { 'Facebook Ads' } else { 'Google Ads' })), ($i + 1), $to, $list.Count) -ForegroundColor DarkGray
    $r = Ask "step=ads&p=$pf&i=$i&n=20"
    $rows = @($r.rows)
    for ($j = 0; $j -lt $rows.Count; $j++) { $list[$i + $j] | Add-Member -NotePropertyName res -NotePropertyValue $rows[$j] -Force }
  }
}

# 2. Đơn POS: từng shop, từng ngày, từng trang.
$shops = @($plan.shops)
$pos = @{}
for ($s = 0; $s -lt $shops.Count; $s++) {
  foreach ($d in $days) {
    $pages = [int]$shops[$s].pages.$d
    $sum = @{ n = 0; k = 0; v = 0; n_old = 0; k_old = 0; v_old = 0; newer = 0; changed = 0; err = ($pages -lt 0) }
    for ($p = 1; $p -le $pages; $p++) {
      Write-Host ("  Hỏi POS {0} ngày {1}: trang {2}/{3}…" -f $shops[$s].name, (DM $d), $p, $pages) -ForegroundColor DarkGray
      $r = Ask "step=pos&s=$s&d=$d&page=$p"
      foreach ($k in @('n', 'k', 'v', 'n_old', 'k_old', 'v_old', 'newer', 'changed')) { $sum[$k] += [double]$r.$k }
    }
    $t = @($shops[$s].thn.$d)
    $sum.diff = @()
    if (-not $sum.err -and ([Math]::Abs($sum.v_old - [double]$t[2]) -ge 1000 -or $sum.k_old -ne [double]$t[1])) {
      for ($p = 1; $p -le $pages; $p++) { $r = Ask "step=pos&s=$s&d=$d&page=$p&diff=1"; $sum.diff += @($r.diff) }
    }
    $pos["$s|$d"] = $sum
  }
}

# 3. Bảng đối chiếu theo Team, đúng kỳ của màn Báo cáo chi phí.
$teams = @(@($acc | ForEach-Object { $_.team }) + @($shops | ForEach-Object { $_.team }) | Sort-Object -Unique)
$bad = 0
foreach ($d in $days) {
  $isToday = ($d -eq $days[-1])
  $title = if ($isToday) { 'HÔM NAY ' + (DM $d) + ' · từ 00:00 tới ' + $start.ToString('HH:mm') } else { 'HÔM QUA ' + (DM $d) + ' · cả ngày' }
  Write-Host ''
  Write-Host ('━━ ' + $title + ' ' + ('━' * [Math]::Max(3, 60 - $title.Length))) -ForegroundColor Yellow
  foreach ($tm in $teams) {
    Write-Host ''
    Write-Host ('Team ' + $tm) -ForegroundColor White
    Write-Host ('  ' + (Pad 'Mục' 26) + (PadL 'THN đang lưu' 17) + (PadL 'Nguồn trả lời' 17) + (PadL 'Chênh' 13) + '   Kết luận') -ForegroundColor DarkGray
    $costT = 0; $costL = 0
    foreach ($pf in @('facebook', 'google')) {
      $l = @($acc | Where-Object { $_.platform -eq $pf -and $_.team -eq $tm })
      if (-not $l.Count) { continue }
      # Spend only grows: a source above THN is spend added after THN read it; a source below THN is a real gap.
      $thn = 0; $live = 0; $errs = @(); $at = $null; $used = 0; $down = 0; $unread = 0
      foreach ($a in $l) {
        $x = @($a.thn.$d); $tv = [double]$x[1]
        if ($a.res.err) { $errs += [string]$a.res.err; continue }
        $lv = [double]$a.res.live.$d * [double]$a.rate.$d
        $thn += $tv; $live += $lv
        if ($lv -gt 0) { $used++ }
        if ($lv -lt $tv - [Math]::Max(1000, 0.005 * $tv)) { $down++ }
        if ($tv -eq 0 -and $lv -ge 1000) { $unread++ }
        if ($lv -gt $tv + 1000 -and $x[2] -and (-not $at -or [string]$x[2] -lt $at)) { $at = [string]$x[2] }
      }
      $costT += $thn; $costL += $live
      $diff = $live - $thn
      $name = if ($pf -eq 'facebook') { 'Chi phí Facebook' } else { 'Chi phí Google' }
      if ($errs.Count -eq $l.Count) { $verdict = "nguồn trả lỗi ($($errs[0]))"; $color = 'Red'; $bad++ }
      elseif ([Math]::Abs($diff) -lt 1000) { $verdict = 'KHỚP'; $color = 'Green' }
      elseif ($down -or (-not $isToday -and ($unread -or $diff -gt [Math]::Max(0.02 * $thn, 50000)))) { $verdict = 'LỆCH'; $color = 'Red'; $bad++ }
      elseif ($isToday) { $verdict = '≈ KHỚP · quảng cáo chạy tiếp sau lần THN đọc ' + (HM $at); $color = 'Green' }
      else { $verdict = '≈ KHỚP · nền tảng cộng muộn sau lần THN đọc ' + (HM $at); $color = 'Green' }
      if ($errs.Count -and $errs.Count -lt $l.Count) { $verdict += " · $($errs.Count) TK không đọc được ($($errs[0]))" }
      Write-Host ('  ' + (Pad ("$name ($used TK)") 26) + (PadL ((N $thn) + ' đ') 17) + (PadL ((N $live) + ' đ') 17) + (PadL ($(if ($diff -ge 0) { '+' } else { '' }) + (N $diff)) 13) + '   ') -NoNewline
      Write-Host $verdict -ForegroundColor $color
    }
    $sT = 0; $sL = 0; $kT = 0; $kL = 0; $newer = 0; $changed = 0; $diffs = @(); $perr = $false
    for ($s = 0; $s -lt $shops.Count; $s++) {
      if ($shops[$s].team -ne $tm) { continue }
      $x = $pos["$s|$d"]; $t = @($shops[$s].thn.$d)
      $sT += 0.9 * [double]$t[2]; $kT += [double]$t[1]; $sL += 0.9 * $x.v_old; $kL += $x.k_old; $newer += $x.newer; $changed += $x.changed; $diffs += $x.diff
      if ($x.err) { $perr = $true }
    }
    if ($kT -or $kL -or $newer) {
      $diff = $sL - $sT
      $real = @($diffs | Where-Object { $_.why -eq 'lệch' -or $_.why -eq 'THN thiếu' })
      if ($perr) { $verdict = 'POS trả lỗi'; $color = 'Red'; $bad++ }
      elseif ([Math]::Abs($diff) -lt 1000 -and $kT -eq $kL) { $verdict = 'KHỚP'; $color = 'Green' }
      elseif (-not $real.Count) { $verdict = "≈ KHỚP · $(@($diffs | Where-Object { $_.why -ne 'mới sau lần đọc' }).Count) đơn vừa đổi trên POS sau lần THN đọc"; $color = 'Green' }
      else { $verdict = "LỆCH · $($real.Count) đơn"; $color = 'Red'; $bad++ }
      Write-Host ('  ' + (Pad 'Doanh số POS (90%)' 26) + (PadL ((N $sT) + ' đ') 17) + (PadL ((N $sL) + ' đ') 17) + (PadL ($(if ($diff -ge 0) { '+' } else { '' }) + (N $diff)) 13) + '   ') -NoNewline
      Write-Host $verdict -ForegroundColor $color
      Write-Host ('  ' + (Pad 'Đơn tính doanh số' 26) + (PadL (N $kT) 17) + (PadL (N $kL) 17) + (PadL ($(if ($kL - $kT -ge 0) { '+' } else { '' }) + (N ($kL - $kT))) 13))
      if ($sT -gt 0 -and $sL -gt 0) { Write-Host ('  ' + (Pad '%CPQC' 26) + (PadL ([string]::Format($VI, '{0:N1}%', 100 * $costT / $sT)) 17) + (PadL ([string]::Format($VI, '{0:N1}%', 100 * $costL / $sL)) 17)) }
      if ($newer) { Write-Host ("  + $newer đơn đặt sau lần THN đọc POS gần nhất, lần đọc sau sẽ vào báo cáo") -ForegroundColor DarkGray }
      foreach ($o in @($diffs | Where-Object { $_.why -ne 'mới sau lần đọc' } | Select-Object -First 5)) { Write-Host ("    đơn #{0}: {1} (POS {2} đ, THN {3} đ)" -f $o.id, $o.why, (N (0.9 * $o.pos)), (N (0.9 * $o.thn))) -ForegroundColor DarkGray }
    }
  }
}
Write-Host ''
if ($bad) { Write-Host "Kết quả: $bad mục chưa khớp, xem dòng màu đỏ." -ForegroundColor Red }
else { Write-Host 'Kết quả: mọi mục khớp với nguồn thật.' -ForegroundColor Green }
Write-Host 'Số "THN đang lưu" là số màn Báo cáo chi phí đang hiện; doanh số hiện 90% giá trị đơn như trên màn.' -ForegroundColor DarkGray
