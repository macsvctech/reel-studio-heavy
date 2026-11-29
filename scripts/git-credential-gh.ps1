# git-credential-gh.ps1 - git credential helper for github.com.
#
# Reads the token that Git Credential Manager already stored in the Windows
# Credential Manager (target "git:https://github.com") and hands it to git.
# Nothing is written to disk, so a rotated token is picked up automatically.
#
# Wired up per-repository with:
#   git config --local credential.https://github.com.helper ""
#   git config --local --add credential.https://github.com.helper "!powershell -NoProfile -ExecutionPolicy Bypass -File <abs path>"
#
# Git calls it as: git-credential-gh.ps1 <get|store|erase>
# and passes key=value lines on stdin.

param([Parameter(Mandatory = $false)][string]$Operation = 'get')

$ErrorActionPreference = 'Stop'

if ($Operation -ne 'get') {
  # 'store' and 'erase' are handled by the Windows Credential Manager itself.
  exit 0
}

# Drain stdin so git never blocks on a full pipe.
$null = [Console]::In.ReadToEnd()

Add-Type -Namespace ReelGit -Name Cred -MemberDefinition @'
[StructLayout(LayoutKind.Sequential, CharSet=CharSet.Unicode)]
public struct CREDENTIAL {
  public int Flags; public int Type; public string TargetName; public string Comment;
  public long LastWritten; public int CredentialBlobSize; public IntPtr CredentialBlob;
  public int Persist; public int AttributeCount; public IntPtr Attributes;
  public string TargetAlias; public string UserName;
}
[DllImport("advapi32.dll", CharSet=CharSet.Unicode, SetLastError=true)]
public static extern bool CredRead(string target, int type, int reservedFlag, out IntPtr credentialPtr);
[DllImport("advapi32.dll", SetLastError=true)]
public static extern bool CredFree(IntPtr cred);
'@

$ptr = [IntPtr]::Zero
if (-not [ReelGit.Cred]::CredRead('git:https://github.com', 1, 0, [ref]$ptr)) {
  # No stored credential: stay silent so git can try the next helper.
  exit 0
}

try {
  $cred = [System.Runtime.InteropServices.Marshal]::PtrToStructure($ptr, [type][ReelGit.Cred+CREDENTIAL])
  $bytes = New-Object byte[] $cred.CredentialBlobSize
  [System.Runtime.InteropServices.Marshal]::Copy($cred.CredentialBlob, $bytes, 0, $cred.CredentialBlobSize)

  # GCM stores the blob as UTF-16LE; fall back to UTF-8 for plain ASCII blobs.
  $secret = ([System.Text.Encoding]::Unicode.GetString($bytes) -replace '[^A-Za-z0-9_]', '')
  if ($secret.Length -lt 20) {
    $secret = ([System.Text.Encoding]::UTF8.GetString($bytes) -replace '[^A-Za-z0-9_]', '')
  }
  if ($secret.Length -lt 20) { exit 0 }

  $user = if ($cred.UserName) { $cred.UserName } else { 'macsvctech' }

  Write-Output "username=$user"
  Write-Output "password=$secret"
} finally {
  [ReelGit.Cred]::CredFree($ptr) | Out-Null
}
