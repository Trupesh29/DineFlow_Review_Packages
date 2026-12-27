param([string]$OutJson)
$ErrorActionPreference = 'Stop'
$root = 'F:\DineFlow-Review-Packages'
$targets = @('PrePublication_20261222T093734Z','PUB04_20261222T094621Z','PUB04D_20261222T095300Z-codex','PUB04D2_20261222T101800Z-codex','PUB04D3_20261222T103942Z-codex','00 - Archive Index')
$excluded = @('PUB04D3_20261222T103942Z-codex\B01','PUB04D3_20261222T103942Z-codex\B02','PUB04D3_20261222T103942Z-codex\B03','PUB04D3_20261222T103942Z-codex\B04','PUB04D3_20261222T103942Z-codex\B05','PUB04D3_20261222T103942Z-codex\B06','PUB04D3_20261222T103942Z-codex\CLAUDE_CONTINUATION_20261222T115037Z')
$broad = @('S-1-5-11','S-1-5-32-545','S-1-1-0','S-1-5-32-546','S-1-5-7','S-1-5-4','S-1-5-2')
function Get-Item-Record($item, $rel) {
  $acl = Get-Acl -LiteralPath $item.FullName
  $isDir = $item.PSIsContainer
  $rp = [bool]($item.Attributes -band [IO.FileAttributes]::ReparsePoint)
  $rec = [ordered]@{
    relPath = $rel; type = $(if ($isDir) {'dir'} else {'file'}); reparse = $rp
    attributes = $item.Attributes.ToString()
    bytes = $(if ($isDir) {$null} else {$item.Length})
    sha256 = $(if ($isDir -or $rp) {$null} else {(Get-FileHash -LiteralPath $item.FullName -Algorithm SHA256).Hash.ToLower()})
    ownerSid = $acl.GetOwner([Security.Principal.SecurityIdentifier]).Value
    protected = $acl.AreAccessRulesProtected
    sddl = $acl.Sddl
    explicitAces = @($acl.Access | Where-Object { -not $_.IsInherited } | ForEach-Object { "$($_.IdentityReference.Translate([Security.Principal.SecurityIdentifier]).Value)|$($_.AccessControlType)|$([int]$_.FileSystemRights)|$($_.InheritanceFlags)|$($_.PropagationFlags)" })
    broadAces = @($acl.Access | Where-Object { $broad -contains $_.IdentityReference.Translate([Security.Principal.SecurityIdentifier]).Value } | ForEach-Object { "$($_.IdentityReference.Translate([Security.Principal.SecurityIdentifier]).Value)|$($_.AccessControlType)|$([int]$_.FileSystemRights)|inh=$($_.IsInherited)" })
  }
  return $rec
}
function Walk($dirItem, $rel, $list, $excludedHits) {
  foreach ($c in (Get-ChildItem -LiteralPath $dirItem.FullName -Force)) {
    $crel = "$rel\$($c.Name)"
    $list.Add((Get-Item-Record $c $crel)) | Out-Null
    $isRp = [bool]($c.Attributes -band [IO.FileAttributes]::ReparsePoint)
    if ($c.PSIsContainer -and -not $isRp) {
      if ($excluded -contains $crel) { $excludedHits.Add($crel) | Out-Null }
      Walk $c $crel $list $excludedHits
    }
  }
}
$me = [Security.Principal.WindowsIdentity]::GetCurrent()
$out = [ordered]@{ capturedLocal = (Get-Date).ToString('o'); identityName = $me.Name; identitySid = $me.User.Value
  elevated = ([Security.Principal.WindowsPrincipal]$me).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
  rootAcl = (Get-Acl -LiteralPath $root).Sddl; targets = @() }
foreach ($t in $targets) {
  $p = Join-Path $root $t
  $ti = Get-Item -LiteralPath $p -Force
  $list = New-Object System.Collections.ArrayList
  $hits = New-Object System.Collections.ArrayList
  $list.Add((Get-Item-Record $ti $t)) | Out-Null
  Walk $ti $t $list $hits
  $out.targets += [ordered]@{ name = $t; items = $list; excludedSubtreesFound = $hits }
}
$out | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $OutJson -Encoding UTF8
foreach ($t in $out.targets) {
  $its = $t.items
  $files = @($its | ? { $_.type -eq 'file' }).Count; $dirs = @($its | ? { $_.type -eq 'dir' }).Count
  $rps = @($its | ? { $_.reparse }).Count
  $prot = @($its | ? { $_.protected }).Count
  $broadItems = @($its | ? { $_.broadAces.Count -gt 0 }).Count
  $explicitBroad = @($its | ? { $_.broadAces | ? { $_ -like '*inh=False' } }).Count
  $explicitAny = @($its | ? { $_.explicitAces.Count -gt 0 }).Count
  $owners = @($its | % { $_.ownerSid } | Sort-Object -Unique)
  "{0}: files={1} dirs={2} reparse={3} protected={4} withBroad={5} explicitBroad={6} withExplicitAces={7} ownerSids={8} excludedFound={9}" -f $t.name,$files,$dirs,$rps,$prot,$broadItems,$explicitBroad,$explicitAny,("$($owners.Count)" + $(if ($owners.Count -eq 1 -and $owners[0] -eq $out.identitySid) {"(=me)"} else {"(CHECK)"})),($t.excludedSubtreesFound -join ';')
}
"identity elevated=$($out.elevated) sidTail=...$($out.identitySid.Substring($out.identitySid.Length-5))"
