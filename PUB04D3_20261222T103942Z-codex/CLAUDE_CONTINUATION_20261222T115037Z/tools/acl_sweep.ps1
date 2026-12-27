param([Parameter(Mandatory)][string]$Target,[Parameter(Mandatory)][string]$OutFile)
# Read-only ACL sweep: every item under $Target must carry only the current owner's FullControl rule.
if(Test-Path -LiteralPath $OutFile){ throw "refuse to overwrite $OutFile" }
$owner=[System.Security.Principal.WindowsIdentity]::GetCurrent().Name
$items=@(Get-Item -LiteralPath $Target)+@(Get-ChildItem -LiteralPath $Target -Recurse -Force)
$bad=@()
foreach($i in $items){
  $a=Get-Acl -LiteralPath $i.FullName
  foreach($r in $a.Access){ if($r.IdentityReference.Value -ne $owner -or $r.AccessControlType -ne 'Allow'){ $bad+= [pscustomobject]@{path=$i.FullName;identity=$r.IdentityReference.Value;rights="$($r.FileSystemRights)"} } }
}
$root=Get-Acl -LiteralPath $Target
$res=[ordered]@{target=$Target;owner=$owner;itemsInspected=$items.Count;rootInheritanceProtected=$root.AreAccessRulesProtected;rootRules=@($root.Access|ForEach-Object{"$($_.IdentityReference)|$($_.FileSystemRights)|inherited=$($_.IsInherited)"});nonOwnerRules=$bad.Count;nonOwnerDetail=$bad;sweptAtUtc=(Get-Date).ToUniversalTime().ToString('o')}
$res|ConvertTo-Json -Depth 4|Out-File -LiteralPath $OutFile -Encoding utf8
$res|ConvertTo-Json -Depth 4
