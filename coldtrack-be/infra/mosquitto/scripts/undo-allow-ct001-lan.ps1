#Requires -RunAsAdministrator
[CmdletBinding(SupportsShouldProcess = $true)]
param()

$ErrorActionPreference = 'Stop'
$ruleName = 'ColdTrack-CT001-MQTTS-Private-8883'
$rule = Get-NetFirewallRule -PolicyStore PersistentStore -Name $ruleName -ErrorAction SilentlyContinue
if (-not $rule) {
    Write-Output 'ColdTrack rule is absent; nothing to undo.'
    return
}
if ($rule.Group -ne 'ColdTrack LAN MQTT' -or
    $rule.Description -ne 'Allow ESP32 192.168.1.37 to 192.168.1.40 TCP 8883 on Private only.') {
    throw 'The existing rule does not match this script. Refusing to remove it.'
}
if ($PSCmdlet.ShouldProcess($ruleName, 'Remove only the ColdTrack firewall allow rule')) {
    Remove-NetFirewallRule -PolicyStore PersistentStore -Name $ruleName
    Write-Output 'ColdTrack allow rule removed. Other firewall rules were not changed.'
}
