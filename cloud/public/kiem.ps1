# THN · kiem: đối chiếu số trên màn Báo cáo chi phí với nguồn gốc (Facebook Ads, Google Ads, POS Pancake). Chỉ đọc.
#   irm https://thn-automation.thn-cloud.workers.dev/kiem.ps1 -UserAgent THN | iex
# Không cần mã, chạy là kiểm luôn. Máy này không giữ khóa nào: Worker THN hỏi thẳng từng nguồn lúc chạy, trả về phản hồi gốc (mã HTTP, thời gian,
# dung lượng, sha256, đoạn JSON) cạnh dòng THN đang lưu, để ai cũng thấy số được hỏi từ nguồn chứ không phải tự sinh.
# Tệp UTF-8 không BOM: Worker phục vụ kèm charset=utf-8 nên irm đọc đúng chữ Việt (PowerShell 5.1 trở lên).
# Tùy chọn:  $env:THN_RANGE = 'today'  (hôm qua + hôm nay; mặc định cả tháng này)
#            $env:THN_TRACE = 'full'   (in đủ mọi lượt gọi nguồn)
#            $env:THN_URL              (máy chủ khác, để thử)
& {
$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch {}
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$Base = if ($env:THN_URL) { $env:THN_URL.TrimEnd('/') } else { 'https://thn-automation.thn-cloud.workers.dev' }
$Range = if ($env:THN_RANGE -eq 'today') { 'today' } else { 'month' }
$Full = $env:THN_TRACE -eq 'full'
$IC = [Globalization.CultureInfo]::InvariantCulture
$VI = [Globalization.CultureInfo]::GetCultureInfo('vi-VN')
$TZ = [TimeSpan]::FromHours(7)
$W = 100

# ---------- in ----------
function Put { for ($i = 0; $i -lt $args.Count; $i += 2) { Write-Host ([string]$args[$i + 1]) -NoNewline -ForegroundColor $args[$i] }; Write-Host '' }
function Part($c, $t) { Write-Host ([string]$t) -NoNewline -ForegroundColor $c }
function N($x, $d = 0) { ([double]$x).ToString('N' + $d, $VI) }
function Sg($x, $d = 0) { $x = [double]$x; if ([Math]::Round($x, $d) -gt 0) { '+' + (N $x $d) } elseif ([Math]::Round($x, $d) -lt 0) { [char]0x2212 + (N (-$x) $d) } else { '0' } }
function Rgt($s, $n) { $s = [string]$s; if ($s.Length -gt $n) { $s.Substring(0, $n - 1) + '…' } else { $s.PadRight($n) } }
function Lft($s, $n) { ([string]$s).PadLeft($n) }
function DM($d) { $d.Substring(8, 2) + '/' + $d.Substring(5, 2) }
function T($v, $fmt = 'HH:mm') {
  if (-not $v) { return '--:--' }
  if ("$v" -match '^\d+$') { $o = if ([double]$v -gt 1e11) { [DateTimeOffset]::FromUnixTimeMilliseconds([long]$v) } else { [DateTimeOffset]::FromUnixTimeSeconds([long]$v) } }
  else { $o = [DateTimeOffset]::Parse([string]$v, $IC) }
  $o.ToOffset($TZ).ToString($fmt, $IC)
}
function Rule { Put DarkGray (' ' + ('─' * ($W - 1))) }
$VERD = @{ ok = @('Green', 'KHỚP'); late = @('Yellow', 'TRỄ'); bad = @('Red', 'LỆCH'); err = @('White', 'KHÔNG ĐỌC') }
$PNAME = @{ facebook = 'Facebook'; google = 'Google' }

# ---------- hỏi Worker ----------
Write-Host ''
Put White ' ▲ THN' Gray '  kiem · đối chiếu Báo cáo chi phí với nguồn gốc'
Rule
$sid = ''
function Ask($q) {
  $r = Invoke-WebRequest -Uri "$Base/api/kiem?range=$Range&$q" -UserAgent 'THN-kiem/2.1' -UseBasicParsing -TimeoutSec 120
  [Text.Encoding]::UTF8.GetString($r.RawContentStream.ToArray()) | ConvertFrom-Json
}
Add-Type -AssemblyName System.Net.Http
$HC = New-Object Net.Http.HttpClient
$HC.Timeout = [TimeSpan]::FromSeconds(150)
[void]$HC.DefaultRequestHeaders.TryAddWithoutValidation('User-Agent', 'THN-kiem/2.1')
# Several asks side by side (the Worker answers each one on its own); a failed one comes back as $null.
function AskMany($qs) {
  $tasks = @($qs | ForEach-Object { $HC.GetByteArrayAsync("$Base/api/kiem?range=$Range&sid=$sid&$_") })
  try { [void][Threading.Tasks.Task]::WaitAll([Threading.Tasks.Task[]]$tasks) } catch {}
  foreach ($t in $tasks) { if ($t.Status -eq 'RanToCompletion') { , ([Text.Encoding]::UTF8.GetString($t.Result) | ConvertFrom-Json) } else { , $null } }
}
try { $plan = Ask 'step=plan' }
catch {
  $st = try { [int]$_.Exception.Response.StatusCode } catch { 0 }
  if ($st -eq 429) { Put Yellow ' ~ ' Gray 'Vừa có một lần kiểm khác chạy. Đợi khoảng 1 phút rồi chạy lại.' } else { Put Red ' × ' Gray ('Không nối được máy chủ: ' + $_.Exception.Message) }
  return
}
$days = @($plan.days); $today = $days[-1]; $sid = [string]$plan.sid
$start = [DateTimeOffset]::Parse($plan.now, $IC).ToOffset($TZ)
Put Green ' √ ' DarkGray 'đã nối máy chủ' DarkGray ('   phiên ' + $sid + ' · chỉ đọc')
Write-Host ''
Put DarkGray ' Máy chủ   ' Gray ([Uri]$Base).Host DarkGray $(if (([Uri]$Base).Scheme -eq 'https') { '   HTTPS · TLS 1.2 · chứng chỉ hợp lệ' } else { '   máy thử (không phải máy chủ thật)' })
Put DarkGray ' Lúc chạy  ' Gray $start.ToString("yyyy-MM-dd'T'HH:mm:ss'+07:00'", $IC)
Put DarkGray ' Kỳ kiểm   ' White ((DM $days[0]) + ' → ' + (DM $today) + '/' + $today.Substring(0, 4)) Gray (' · ' + $days.Count + ' ngày') DarkGray (' · hôm nay tính tới ' + $start.ToString('HH:mm', $IC))
Put DarkGray ' Nguồn     ' Gray 'graph.facebook.com v26.0 · googleads.googleapis.com v26 · pos.pages.fm v1'
Put DarkGray ' THN lưu   ' Gray 'Cloudflare D1' DarkGray ' · bảng cost_day, pos_order'
Put DarkGray ' Khóa      ' Gray 'nằm trên Worker' DarkGray ' · máy này không giữ khóa nào · chỉ đọc'
Write-Host ''

$acc = @($plan.accounts); $shops = @($plan.shops)
$teams = @(@($acc | ForEach-Object { $_.team }) + @($shops | ForEach-Object { $_.team }) | Sort-Object -Unique)
$TR = New-Object System.Collections.ArrayList
$USED = New-Object System.Collections.ArrayList
$jobs = 0
foreach ($pf in 'facebook', 'google') { $jobs += [Math]::Ceiling(@($acc | Where-Object { $_.platform -eq $pf }).Count / 20) }
$jobs += [Math]::Ceiling($shops.Count * $days.Count / 4)
$script:done = 0
function Prog($what) {
  $script:done++; $n = 30; $f = [int][Math]::Floor($n * ($script:done - 1) / [Math]::Max(1, $jobs))
  Write-Host ("`r" + (' Đang hỏi nguồn  ' + ('■' * $f) + ('·' * ($n - $f)) + '  ' + $script:done + '/' + $jobs + '  ' + $what).PadRight($W + 10)) -NoNewline -ForegroundColor DarkGray
}
$sw = [Diagnostics.Stopwatch]::StartNew()
$d1 = [double]$plan.d1

# 1. Chi phí quảng cáo: mỗi tài khoản một lượt, đủ mọi ngày của kỳ.
foreach ($pf in 'facebook', 'google') {
  $list = @($acc | Where-Object { $_.platform -eq $pf })
  for ($i = 0; $i -lt $list.Count; $i += 20) {
    Prog ($PNAME[$pf] + ' · tài khoản ' + ($i + 1) + '–' + [Math]::Min($i + 20, $list.Count))
    $one = @(AskMany @("step=ads&p=$pf&i=$i&n=20"))[0]
    $ar = if ($one) { @($one.rows) } else { @(1..20 | ForEach-Object { [pscustomobject]@{ err = 'Worker lỗi'; code = 'worker' } }) }
    for ($j = 0; $j -lt [Math]::Min(20, $list.Count - $i); $j++) {
      $x = $ar[$j]; if (-not $x) { $x = [pscustomobject]@{ err = 'không có phản hồi'; code = 'none' } }
      $list[$i + $j] | Add-Member -NotePropertyName res -NotePropertyValue $x -Force
      if ($x.t) { [void]$TR.Add($x.t) }
    }
  }
}
# 2. POS: mỗi shop, mỗi ngày một lượt (Worker đọc đủ các trang của ngày đó).
$pos = @{}
$work = @(for ($s = 0; $s -lt $shops.Count; $s++) { foreach ($d in $days) { , @($s, $d) } })
for ($i = 0; $i -lt $work.Count; $i += 4) {
  $part = @($work[$i..([Math]::Min($i + 3, $work.Count - 1))])
  Prog ('POS · ' + (($part | ForEach-Object { $shops[$_[0]].name + ' ' + (DM $_[1]) } | Select-Object -Unique) -join ', '))
  $qs = @($part | ForEach-Object { $t = @($shops[$_[0]].thn.($_[1])); 'step=pos&s=' + $_[0] + '&d=' + $_[1] + '&tk=' + [int]$t[1] + '&tv=' + [Math]::Round([double]$t[2]) })
  $res = @(AskMany $qs)
  for ($j = 0; $j -lt $part.Count; $j++) {
    $r = $res[$j]; if (-not $r) { $r = [pscustomobject]@{ err = 'Worker lỗi'; code = 'worker'; trace = @() } }
    foreach ($x in @($r.trace)) { if ($x) { [void]$TR.Add($x) } }
    $r | Add-Member -NotePropertyName trs -NotePropertyValue @($r.trace | Where-Object { $_ }) -Force
    if ($r.d1) { $d1 += [double]$r.d1 }
    $pos["$($part[$j][0])|$($part[$j][1])"] = $r
  }
}
$sw.Stop()
Write-Host ("`r" + (' ' * ($W + 10)) + "`r") -NoNewline

# Số thứ tự theo giờ gọi, để nhật ký đọc từ trên xuống như lúc chạy.
$k = 0
foreach ($x in @($TR | Sort-Object { $_.at })) { $k++; $x | Add-Member -NotePropertyName no -NotePropertyValue $k -Force }
$dig = [Math]::Max(2, "$k".Length)
function No($x) { '#' + ([string]$x.no).PadLeft($dig, '0') }
function Refs($list) {
  $n = @($list | Where-Object { $_ -and $_.no } | ForEach-Object { [int]$_.no } | Sort-Object -Unique)
  if (-not $n.Count) { return '—' }
  $f = { param($v) '#' + ([string]$v).PadLeft($dig, '0') }
  if ($n.Count -le 2) { ($n | ForEach-Object { & $f $_ }) -join ' ' } else { (& $f $n[0]) + '…' + (& $f $n[-1]) }
}

# ---------- 3. đối chiếu ----------
$cell = @{}; $sum = @{}; $ev = @{}; $late = @{}; $cnt = @{ ok = 0; late = 0; bad = 0; err = 0; total = 0 }
foreach ($tm in $teams) { $ev[$tm] = New-Object System.Collections.ArrayList; $late[$tm] = New-Object System.Collections.ArrayList }
function Ev($tm, $mark, $color, $head, $lines, $verdict, $amt = 1e15) { [void]$ev[$tm].Add([pscustomobject]@{ mark = $mark; color = $color; head = $head; lines = $lines; verdict = $verdict; amt = [Math]::Abs([double]$amt) }) }
# A late note: what moved, on which day, by how much and why; printed grouped by source.
function Late($tm, $src, $d, $amt, $why) { [void]$late[$tm].Add([pscustomobject]@{ src = $src; d = $d; amt = [double]$amt; why = $why }) }
$END = { param($d) [DateTimeOffset]::Parse($d + 'T00:00:00+07:00', $IC).AddDays(1) }
function Cell($tm, $m, $d, $s) { $cell["$tm|$m|$d"] = $s; if ($s -ne 'none' -and $s -ne 'err') { $cnt.total++; if ($s -eq 'ok') { $cnt.ok++ } elseif ($s -eq 'late') { $cnt.late++ } } }
function Worst($a, $b) { $o = @{ none = 0; ok = 1; late = 2; err = 3; bad = 4 }; if ($o[$b] -gt $o[$a]) { $b } else { $a } }
function Money($v, $cur, $rate) { if ($cur -eq 'VND') { '' } else { ' × ' + (N $rate) } }
function Why($x) {
  switch -regex ([string]$x.code) {
    '^http_429$' { 'Nguồn từ chối vì hết hạn mức API. Chưa kiểm được, chạy lại sau ít phút.' }
    '^http_(400|401|403)$' { 'Nguồn từ chối khóa đọc (' + ($x.code -replace 'http_', 'HTTP ') + '). Chưa kiểm được tài khoản này.' }
    '^no_' { 'Worker chưa có khóa đọc tài khoản này.' }
    default { 'Không đọc được: ' + $x.err + '.' }
  }
}

foreach ($tm in $teams) {
  $costT = 0.0; $costL = 0.0
  foreach ($pf in 'facebook', 'google') {
    $l = @($acc | Where-Object { $_.platform -eq $pf -and $_.team -eq $tm })
    if (-not $l.Count) { continue }
    $okA = @($l | Where-Object { -not $_.res.err }); $errA = @($l | Where-Object { $_.res.err })
    $AD = @{ thn = 0.0; src = 0.0; tr = @($l | ForEach-Object { $_.res.t }); badDays = 0; err = $errA.Count; all = $l.Count; firstErr = $errA | Select-Object -First 1 }
    foreach ($a in $errA) {
      $cnt.err++
      $src = if ($a.res.raw) { [string]$a.res.raw } else { [string]$a.res.err }
      [void]$USED.Add($a.res.t)
      Ev $tm '?' 'White' ($PNAME[$pf] + ' · ' + $a.ref + ' · cả kỳ') @(, @(((No $a.res.t) + ' ←'), 'DarkCyan', $src, '')) (Why $a.res)
    }
    foreach ($a in $okA) { foreach ($d in $days) { $AD.thn += [double]@($a.thn.$d)[1] } }
    foreach ($d in $days) {
      if (-not $okA.Count) { Cell $tm $pf $d 'err'; continue }
      $st = 'ok'; $up = @{ open = 0.0; unread = 0.0; settle = 0.0 }; $readAt = $null
      $closed = (& $END $d).AddHours(2)   # a day's spend is settled about two hours after midnight
      foreach ($a in $okA) {
        $x = @($a.thn.$d); $tv = [double]$x[1]; $sp = [double]$x[0]; $rate = [double]$a.rate.$d; $lsp = [double]$a.res.live.$d; $lv = $lsp * $rate
        $AD.src += $lv
        $kind = $null
        $at = if ($x[2]) { [DateTimeOffset]::Parse([string]$x[2], $IC) } else { $null }
        if ($lv -lt $tv - [Math]::Max(1000, 0.005 * $tv)) { $kind = 'over' }
        elseif ($lv -gt $tv + 1000) {
          # Spend only grows. Above THN is late while THN has not read the closed day; once it has, a big gap is real.
          if (-not $at) { if ($start -gt (& $END $d).AddDays(1)) { $kind = 'unread' } else { $st = Worst $st 'late'; $up.unread += $lv - $tv } }
          elseif ($at -lt $closed) { $st = Worst $st 'late'; $up.open += $lv - $tv; if (-not $readAt -or $at -lt $readAt) { $readAt = $at } }
          elseif (($lv - $tv) -gt [Math]::Max(0.02 * $tv, 50000)) { $kind = 'under' }
          else { $st = Worst $st 'late'; $up.settle += $lv - $tv }
        }
        if ($kind) {
          $st = 'bad'; $cnt.bad++
          $rt = Money $lv $a.cur $rate
          $thnLine = if ($x[2]) { @('THN', 'Gray', ('cost_day{acc=' + $a.ref + ', date=' + $d + '} spend=' + $sp.ToString('0.00', $IC) + ' ' + $a.cur + $rt), (' = ' + (N $tv) + ' ₫ · đọc ' + (T $x[2]))) } else { @('THN', 'Gray', ('cost_day{acc=' + $a.ref + ', date=' + $d + '}'), ' → không có dòng nào') }
          $srcLine = @(((No $a.res.t) + ' ←'), 'DarkCyan', [string]$a.res.raw.$d, ($rt + ' = ' + (N $lv) + ' ₫'))
          $verdict = switch ($kind) { 'over' { 'nguồn thấp hơn THN ' + (N ($tv - $lv)) + ' ₫. Chi phí không thể giảm → THN đọc thừa.' } 'unread' { 'THN chưa đọc tài khoản này ngày ' + (DM $d) + ' (' + (N $lv) + ' ₫).' } default { 'THN đọc thiếu ' + (N ($lv - $tv)) + ' ₫ so với nguồn.' } }
          Ev $tm '×' 'Red' ((DM $d) + ' · ' + $PNAME[$pf] + ' · ' + $a.ref) @($thnLine, $srcLine) $verdict ($lv - $tv)
          [void]$USED.Add($a.res.t)
        }
      }
      if ($st -eq 'bad') { $AD.badDays++ }
      if ($up.open) { Late $tm $PNAME[$pf] $d $up.open $(if ($d -eq $today) { 'quảng cáo vẫn chạy sau lần THN đọc' } else { 'THN đọc lần cuối khi ngày chưa hết' }) }
      if ($up.unread) { Late $tm $PNAME[$pf] $d $up.unread 'THN chưa đọc ngày này' }
      if ($up.settle) { Late $tm $PNAME[$pf] $d $up.settle 'nền tảng chốt số muộn' }
      Cell $tm $pf $d $st
    }
    $sum["$tm|$pf"] = $AD
    $costT += $AD.thn; $costL += $AD.src
  }

  # POS
  $P = @{ thn = 0.0; src = 0.0; kt = 0; kl = 0; tr = @(); bad = 0; has = $false }
  for ($s = 0; $s -lt $shops.Count; $s++) {
    if ($shops[$s].team -ne $tm) { continue }
    $P.has = $true
    foreach ($d in $days) {
      $x = $pos["$s|$d"]; $t = @($shops[$s].thn.$d); $P.tr += @($x.trs)
      $key = "$tm|pos|$d"
      $prev = if ($cell.ContainsKey($key)) { $cell[$key] } else { 'none' }
      if ($x.err) {
        $cnt.err++
        Ev $tm '?' 'White' ((DM $d) + ' · POS · ' + $shops[$s].name) @(, @(((Refs $x.trs) + ' ←'), 'DarkCyan', [string]$x.err, '')) 'POS không trả lời ngày này. Chưa kiểm được, chạy lại sau.'
        $cell[$key] = Worst $prev 'err'; continue
      }
      $sT = 0.9 * [double]$t[2]; $sL = 0.9 * [double]$x.v_old
      $P.thn += $sT; $P.src += $sL; $P.kt += [int]$t[1]; $P.kl += [int]$x.k_old
      $diffs = @($x.diff | Where-Object { $_ })
      $real = @($diffs | Where-Object { $_.code -eq 'missing' -or $_.code -eq 'drift' })
      $st = if ([Math]::Abs($sL - $sT) -lt 1000 -and [int]$t[1] -eq [int]$x.k_old) { 'ok' } elseif (-not $real.Count) { 'late' } else { 'bad' }
      if (-not [int]$t[1] -and -not [int]$x.k_old -and -not [int]$x.newer) { $st = 'none' }
      $ref = Refs $x.trs
      foreach ($o in $real) {
        $cnt.bad++; $P.bad++
        $verdict = if ($o.code -eq 'missing') { 'THN thiếu đơn này: ' + (N $o.pos) + ' × 90% = ' + (N (0.9 * $o.pos)) + ' ₫ doanh số.' } else { 'giá trị lệch: nguồn ' + (N (0.9 * $o.pos)) + ' ₫, THN ' + (N (0.9 * $o.thn)) + ' ₫ (đã nhân 90%).' }
        [void]$USED.Add(@($x.trs)[0])
        Ev $tm '×' 'Red' ((DM $d) + ' · POS · ' + $shops[$s].name + ' · đơn #' + $o.id) @(@(($ref + ' ←'), 'DarkCyan', [string]$o.raw, ''), @('THN', 'Gray', [string]$o.thn_row, '')) $verdict (0.9 * ($o.pos - $o.thn))
      }
      if ([int]$x.changed) { Late $tm 'POS · đơn sửa sau lần THN đọc' $d ([int]$x.changed) '' }
      if ([int]$x.newer) { Late $tm 'POS · đơn mới sau lần THN đọc' $d ([int]$x.newer) '' }
      $cell[$key] = Worst $prev $st
    }
  }
  if ($P.has) { foreach ($d in $days) { $k2 = "$tm|pos|$d"; $v = $cell[$k2]; $cell.Remove($k2); Cell $tm 'pos' $d $v } }
  $P.costT = $costT; $P.costL = $costL
  $sum["$tm|pos"] = $P
}

# ---------- 4. in ----------
# Nhật ký gọi nguồn
$all = @($TR | Sort-Object { [int]$_.no })
$mb = (($all | Measure-Object kb -Sum).Sum) / 1024
Put White ' NHẬT KÝ GỌI NGUỒN' DarkGray (Lft ($all.Count.ToString() + ' lượt · ' + (N ($sw.ElapsedMilliseconds / 1000) 1) + ' s · ' + (N $mb 2) + ' MB · cột cuối: sha256 phản hồi gốc') ($W - 18))
$show = $all
if (-not $Full -and $all.Count -gt 8) {
  # Errors first, then one line per source host, then the calls named as evidence, then the earliest ones.
  $pick = New-Object System.Collections.ArrayList
  $add = { param($x) if ($x -and $pick.Count -lt 8 -and -not $pick.Contains($x)) { [void]$pick.Add($x) } }
  foreach ($x in @($all | Where-Object { $_.st -ne 200 } | Select-Object -First 3)) { & $add $x }
  foreach ($g in @($all | Group-Object host)) { & $add (@($g.Group | Where-Object { $USED -contains $_ }) + @($g.Group))[0] }
  foreach ($x in @($all | Where-Object { $USED -contains $_ })) { & $add $x }
  foreach ($x in $all) { & $add $x }
  $show = @($pick | Sort-Object { [int]$_.no })
}
foreach ($x in $show) {
  $m = if ($x.host -like 'googleads*') { 'POST' } else { 'GET' }
  Part DarkGray (' ' + (No $x) + ' ' + (T $x.at 'HH:mm:ss.fff') + ' ' + $m.PadRight(5))
  Part Cyan (Rgt $x.host 25)
  Part Gray (Rgt $x.path 43)
  Part $(if ([int]$x.st -eq 200) { 'Green' } else { 'Yellow' }) (' ' + $x.st)
  Part DarkGray ((Lft $(if ([int]$x.ms -ge 1000) { (N ($x.ms / 1000) 2) + 's' } else { [string]$x.ms + 'ms' }) 7) + (Lft ((N $x.kb 1) + 'KB') 7))
  Put DarkCyan ('  ' + $x.sha.Substring(0, 8))
}
if ($show.Count -lt $all.Count) { Put DarkGray (' … ' + ($all.Count - $show.Count) + ' lượt nữa · gõ ') Gray "`$env:THN_TRACE='full'" DarkGray (' trước khi chạy để in đủ ' + $all.Count + ' dòng') }
Put DarkGray (' Google Ads đọc bằng lệnh search (POST chỉ đọc). D1: đọc ' + (N $d1) + ' dòng.')
Write-Host ''

$c = @(19, 16, 16, 14, 16, 13)
function Bar($l, $m, $r) { Put DarkGray (' ' + $l + (($c | ForEach-Object { '─' * $_ }) -join $m) + $r) }
function Row($name, $a, $b, $d, $st, $extra, $refs) {
  $col = $VERD[$st][0]
  Part DarkGray ' │'; Part White (Rgt (' ' + $name) $c[0]); Part DarkGray '│'
  Part Gray (Lft ($a + ' ') $c[1]); Part DarkGray '│'; Part Gray (Lft ($b + ' ') $c[2]); Part DarkGray '│'
  Part $(if ($st -eq 'ok' -or $d -eq '—') { 'DarkGray' } else { $col }) (Lft ($d + ' ') $c[3]); Part DarkGray '│'
  Part $col (Rgt (' ● ' + $VERD[$st][1] + $extra) $c[4]); Part DarkGray '│'
  Part DarkCyan (Rgt (' ' + $refs) $c[5]); Put DarkGray '│'
}
function Over($tm, $m) {
  $o = 'none'; foreach ($d in $days) { $v = $cell["$tm|$m|$d"]; if ($v) { $o = Worst $o $v } }
  if ($o -eq 'err') { $bad = @($days | Where-Object { $cell["$tm|$m|$d"] -eq 'err' }).Count; if ($bad -lt $days.Count) { $o = 'late' } }
  if ($o -eq 'none') { 'ok' } else { $o }
}
function Strip($label, $m, $tm) {
  Part DarkGray (' ' + $label.PadRight(10))
  foreach ($d in $days) {
    $v = $cell["$tm|$m|$d"]
    switch ($v) { 'ok' { Part Green '■ ' } 'late' { Part Yellow '■ ' } 'bad' { Part Red '■ ' } 'err' { Part White '? ' } default { Part DarkGray '· ' } }
  }
  Write-Host ''
}
function Axis {
  $n = $days.Count
  if ($n -lt 8) { Put DarkGray ((' ' * 11) + (DM $days[0]) + ' → ' + (DM $today)); return }
  $a = (' ' * (2 * $n + 2)).ToCharArray()
  foreach ($i in @(0, [int][Math]::Floor($n / 2), ($n - 1))) { $lab = DM $days[$i]; $p = [Math]::Min(2 * $i, 2 * $n - 4); for ($j = 0; $j -lt 5; $j++) { $a[$p + $j] = $lab[$j] } }
  Put DarkGray ((' ' * 11) + (-join $a))
}

foreach ($tm in $teams) {
  Put White (' TEAM ' + $tm) DarkGray ('  · ' + (DM $days[0]) + ' → ' + (DM $today))
  Bar '┌' '┬' '┐'
  Part DarkGray ' │'
  $hd = @('Mục', 'THN lưu', 'Nguồn gốc', 'Chênh', 'Kết luận', 'Bằng chứng')
  for ($i = 0; $i -lt 6; $i++) { Part Gray $(if ($i -eq 0 -or $i -ge 4) { Rgt (' ' + $hd[$i]) $c[$i] } else { Lft ($hd[$i] + ' ') $c[$i] }); Part DarkGray '│' }
  Write-Host ''
  Bar '├' '┼' '┤'
  foreach ($pf in 'facebook', 'google') {
    $AD = $sum["$tm|$pf"]; if (-not $AD) { continue }
    $o = Over $tm $pf
    if ($AD.err -eq $AD.all) { $code = [string]$AD.firstErr.res.code; Row ('Chi phí ' + $PNAME[$pf]) '—' ($(if ($code -like 'http_*') { $code -replace 'http_', 'HTTP ' } else { 'không đọc' })) '—' 'err' '' (Refs $AD.tr); continue }
    $ex = if ($o -eq 'bad') { ' ' + $AD.badDays + ' ngày' } elseif ($AD.err) { ' · ' + $AD.err + '?' } else { '' }
    Row ('Chi phí ' + $PNAME[$pf]) (N $AD.thn) (N $AD.src) (Sg ($AD.src - $AD.thn)) $o $ex (Refs $AD.tr)
  }
  $P = $sum["$tm|pos"]
  if ($P -and $P.has) {
    $o = Over $tm 'pos'
    Row 'Doanh số POS 90%' (N $P.thn) (N $P.src) (Sg ($P.src - $P.thn)) $o $(if ($P.bad) { ' ' + $P.bad + ' đơn' } else { '' }) (Refs $P.tr)
    $ko = if ($P.kt -eq $P.kl) { 'ok' } else { $o }
    Row 'Đơn tính DS' (N $P.kt) (N $P.kl) (Sg ($P.kl - $P.kt)) $ko '' (Refs $P.tr)
    if ($P.thn -gt 0 -and $P.src -gt 0) {
      $a = 100 * $P.costT / $P.thn; $b = 100 * $P.costL / $P.src; $dd = [Math]::Round($b - $a, 1)
      Row '%CPQC' ((N $a 1) + ' %') ((N $b 1) + ' %') (Sg $dd 1) $(if ([Math]::Abs($dd) -lt 0.5) { 'ok' } else { 'late' }) '' 'tính lại'
    }
  }
  Bar '└' '┴' '┘'
  if ($sum["$tm|facebook"]) { Strip 'Facebook' 'facebook' $tm }
  if ($sum["$tm|google"]) { Strip 'Google' 'google' $tm }
  if ($P -and $P.has) { Strip 'POS' 'pos' $tm }
  Axis
  Write-Host ''
  foreach ($e in @($ev[$tm] | Sort-Object amt -Descending | Select-Object -First 12)) {
    Put $e.color (' ' + $e.mark + ' ') White $e.head
    foreach ($ln in $e.lines) { Put DarkGray ('   ' + ([string]$ln[0]).PadRight(7)) $ln[1] $ln[2] DarkGray $ln[3] }
    Put DarkGray '   ⇒ ' Gray $e.verdict
    Write-Host ''
  }
  if ($ev[$tm].Count -gt 12) { Put DarkGray ('   … ' + ($ev[$tm].Count - 12) + ' chỗ lệch nữa'); Write-Host '' }
  $lt = @($late[$tm])
  if ($lt.Count) {
    foreach ($g in @($lt | Group-Object { $_.src + '|' + $_.why })) {
      $it = @($g.Group | Sort-Object d); $tot = ($it | Measure-Object amt -Sum).Sum; $x = $it[0]
      $it = @($it | Group-Object d | ForEach-Object { $_.Group[0] })
      $dl = { param($d) if ($d -eq $today) { 'hôm nay' } else { DM $d } }
      $when = if ($it.Count -le 2) { (($it | ForEach-Object { & $dl $_.d }) -join ', ') } else { (& $dl $it[0].d) + ' → ' + (& $dl $it[-1].d) + ' (' + $it.Count + ' ngày)' }
      $amt = if ($x.src -like 'POS*') { (N $tot) + ' đơn' } else { '+' + (N $tot) + ' ₫' }
      Put Yellow ' ~ ' Gray ((Rgt $x.src 30) + (Lft $amt 16)) DarkGray ('  ' + $when + $(if ($x.why) { ' · ' + $x.why } else { '' }))
    }
    Put DarkGray '   ~ là trễ, không phải lỗi: nguồn nhích lên sau lần THN đọc.'
    Write-Host ''
  }
}

# Biên bản
Rule
$joined = ($all | ForEach-Object { $_.sha }) -join ''
$hash = [Security.Cryptography.SHA256]::Create().ComputeHash([Text.Encoding]::ASCII.GetBytes($joined))
$hex = (-join ($hash | ForEach-Object { $_.ToString('x2') })).Substring(0, 32)
$grp = ($hex -split '(.{4})' | Where-Object { $_ }) -join ' '
Part White ' BIÊN BẢN  '
Part Red ([string]$cnt.bad + ' LỆCH'); Part DarkGray ' · '; Part White ([string]$cnt.err + ' KHÔNG ĐỌC'); Part DarkGray ' · '
Part Yellow ([string]$cnt.late + ' TRỄ'); Part DarkGray ' · '; Put Green ([string]$cnt.ok + '/' + $cnt.total + ' KHỚP')
Put DarkGray ' Phản hồi   ' Gray ([string]$all.Count + ' phản hồi gốc') DarkGray ' · sha256 gộp ' DarkCyan $grp
Put DarkGray ' Mã         ' White ('THN-KIEM-' + $start.ToString('yyyyMMdd-HHmm', $IC) + '-' + $sid)
Put DarkGray ' "THN lưu" là số màn Báo cáo chi phí đang hiện. Doanh số = 90% giá trị đơn. Tiền tính bằng ₫.'
Write-Host ''
}
