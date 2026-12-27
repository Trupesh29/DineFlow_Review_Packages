param([string]$Report)
$ErrorActionPreference = 'Stop'
$root = 'F:\DineFlow-Review-Packages'
$inv = Get-Content -LiteralPath "$Report\backups\ACL_INVENTORY_BEFORE.json" -Raw -Encoding UTF8 | ConvertFrom-Json
$me = [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
if ($me -ne $inv.identitySid) { throw 'Identity changed since inventory' }
$broad = @('S-1-5-11','S-1-5-32-545','S-1-1-0','S-1-5-32-546','S-1-5-7','S-1-5-4','S-1-5-2')
$exPrefixes = @('B01','B02','B03','B04','B05','B06','CLAUDE_CONTINUATION_20261222T115037Z') | % { "PUB04D3_20261222T103942Z-codex\$_" }
function Is-Excluded($rel) { foreach ($e in $exPrefixes) { if ($rel -eq $e -or $rel.StartsWith("$e\")) { return $true } }; return $false }
$ledger = New-Object System.Collections.ArrayList
$results = New-Object System.Collections.ArrayList
$n = 0
foreach ($t in $inv.targets) {
  $n++
  $path = Join-Path $root $t.name
  # --- precheck: every item present, file bytes+hash unchanged, ACL SDDL unchanged
  foreach ($it in $t.items) {
    $fp = Join-Path $root $it.relPath
    if (-not (Test-Path -LiteralPath $fp)) { throw "PRECHECK missing $($it.relPath)" }
    if ($it.type -eq 'file') {
      $h = (Get-FileHash -LiteralPath $fp -Algorithm SHA256).Hash.ToLower()
      if ($h -ne $it.sha256) { throw "PRECHECK hash changed $($it.relPath)" }
    }
    if ((Get-Acl -LiteralPath $fp).Sddl -ne $it.sddl) { throw "PRECHECK ACL changed $($it.relPath)" }
  }
  $live = @(Get-ChildItem -LiteralPath $path -Recurse -Force -Attributes !ReparsePoint).Count + 1
  if ($live -ne @($t.items).Count) { throw "PRECHECK item count $live vs $(@($t.items).Count) for $($t.name)" }
  # --- apply
  $cmds = @(
    @('/grant', "*${me}:(OI)(CI)F"),
    @('/inheritance:d'),
    @('/remove:g', '*S-1-5-11', '*S-1-5-32-545')
  )
  foreach ($c in $cmds) {
    $out = & icacls.exe $path @c 2>&1
    $code = $LASTEXITCODE
    $ledger.Add([ordered]@{ target = $t.name; args = ($c -join ' ').Replace($me,'<ownerSid>'); exit = $code; output = ($out -join ' | ') }) | Out-Null
    if ($code -ne 0) { $ledger | ConvertTo-Json -Depth 5 | Set-Content "$Report\backups\apply_ledger.json" -Encoding UTF8; throw "APPLY failed $($t.name) $($c -join ' ') exit=$code" }
  }
  # --- verify every item
  $broadLeft = 0; $ownerMissing = 0; $hashBad = 0; $exclChanged = 0; $inScope = 0; $exclCount = 0
  foreach ($it in $t.items) {
    $fp = Join-Path $root $it.relPath
    $acl = Get-Acl -LiteralPath $fp
    if (Is-Excluded $it.relPath) {
      $exclCount++
      if ($acl.Sddl -ne $it.sddl) { $exclChanged++ }
    } else {
      $inScope++
      $sids = @($acl.Access | % { $_.IdentityReference.Translate([Security.Principal.SecurityIdentifier]).Value })
      if (@($sids | ? { $broad -contains $_ }).Count -gt 0) { $broadLeft++ }
      $ownerFull = @($acl.Access | ? { $_.AccessControlType -eq 'Allow' -and $_.IdentityReference.Translate([Security.Principal.SecurityIdentifier]).Value -eq $me -and (($_.FileSystemRights -band [Security.AccessControl.FileSystemRights]::FullControl) -eq [Security.AccessControl.FileSystemRights]::FullControl) }).Count
      if ($ownerFull -lt 1) { $ownerMissing++ }
    }
    if ($it.type -eq 'file') { if ((Get-FileHash -LiteralPath $fp -Algorithm SHA256).Hash.ToLower() -ne $it.sha256) { $hashBad++ } }
  }
  $rootAcl = Get-Acl -LiteralPath $path
  $r = [ordered]@{ target = $t.name; itemsInScope = $inScope; itemsExcluded = $exclCount; broadRemaining = $broadLeft; ownerFullMissing = $ownerMissing; hashChanged = $hashBad; excludedSddlChanged = $exclChanged; rootProtected = $rootAcl.AreAccessRulesProtected; rootPrincipals = (($rootAcl.Access | % { $_.IdentityReference.Translate([Security.Principal.SecurityIdentifier]).Value + ':' + $_.FileSystemRights + ':inh=' + $_.IsInherited }) -join '; ').Replace($me,'<ownerSid>') }
  $results.Add($r) | Out-Null
  "T$n $($t.name): inScope=$inScope excluded=$exclCount broadRemaining=$broadLeft ownerFullMissing=$ownerMissing hashChanged=$hashBad excludedChanged=$exclChanged rootProtected=$($rootAcl.AreAccessRulesProtected)"
  if ($broadLeft -or $ownerMissing -or $hashBad -or $exclChanged -or -not $rootAcl.AreAccessRulesProtected) {
    $ledger | ConvertTo-Json -Depth 5 | Set-Content "$Report\backups\apply_ledger.json" -Encoding UTF8
    $results | ConvertTo-Json -Depth 5 | Set-Content "$Report\backups\apply_results.json" -Encoding UTF8
    throw "VERIFY failed for $($t.name); stopping before next target"
  }
}
$ledger | ConvertTo-Json -Depth 5 | Set-Content "$Report\backups\apply_ledger.json" -Encoding UTF8
$results | ConvertTo-Json -Depth 5 | Set-Content "$Report\backups\apply_results.json" -Encoding UTF8
'ALL TARGETS APPLIED AND VERIFIED'
