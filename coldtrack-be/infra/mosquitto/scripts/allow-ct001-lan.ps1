#Requires -RunAsAdministrator
[CmdletBinding(SupportsShouldProcess = $true)]
param()

$ErrorActionPreference = 'Stop'
$ruleName = 'ColdTrack-CT001-MQTTS-Private-8883'

# This allow rule does not override any broader allow rules already present.
if (Get-NetFirewallRule -PolicyStore PersistentStore -Name $ruleName -ErrorAction SilentlyContinue) {
    throw "Rule $ruleName already exists. Inspect it or run the matching rollback script; no change made."
}
$address = Get-NetIPAddress -AddressFamily IPv4 -IPAddress '192.168.1.40'
$profile = Get-NetConnectionProfile -InterfaceIndex $address.InterfaceIndex
if ($profile.NetworkCategory -ne 'Private') {
    throw 'The interface owning 192.168.1.40 must already be Private. No network profile was changed.'
}
$rule = @{
    Name = $ruleName
    DisplayName = 'ColdTrack CT-001 MQTTS Private 8883'
    Group = 'ColdTrack LAN MQTT'
    Description = 'Allow ESP32 192.168.1.37 to 192.168.1.40 TCP 8883 on Private only.'
    PolicyStore = 'PersistentStore'
    Direction = 'Inbound'
    Action = 'Allow'
    Enabled = 'True'
    Protocol = 'TCP'
    LocalPort = 8883
    LocalAddress = '192.168.1.40'
    RemoteAddress = '192.168.1.37'
    Profile = 'Private'
    InterfaceAlias = $address.InterfaceAlias
}
if ($PSCmdlet.ShouldProcess('192.168.1.40:8883 from 192.168.1.37, Private', 'Create ColdTrack firewall allow rule')) {
    New-NetFirewallRule @rule | Select-Object Name, Enabled, Profile, Direction, Action
}
