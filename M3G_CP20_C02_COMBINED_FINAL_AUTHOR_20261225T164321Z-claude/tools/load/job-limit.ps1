# powershell -File job-limit.ps1 <pid> <MiB>   Puts one process of this run under a Windows job object that allows it at most <MiB> of memory of its own (committed, which is stricter than resident). Holds the job until the process ends; prints the peak.
param([int]$Id, [int]$MiB)
Add-Type -TypeDefinition @'
using System; using System.Runtime.InteropServices;
public static class Job {
  [StructLayout(LayoutKind.Sequential)] public struct Basic { public long a, b; public uint LimitFlags; public UIntPtr min, max; public uint active; public UIntPtr affinity; public uint prio, sched; }
  [StructLayout(LayoutKind.Sequential)] public struct Io { public ulong a, b, c, d, e, f; }
  [StructLayout(LayoutKind.Sequential)] public struct Ext { public Basic basic; public Io io; public UIntPtr ProcessMemoryLimit, JobMemoryLimit, PeakProcess, PeakJob; }
  [DllImport("kernel32", SetLastError = true)] public static extern IntPtr CreateJobObject(IntPtr a, string n);
  [DllImport("kernel32", SetLastError = true)] public static extern bool SetInformationJobObject(IntPtr j, int c, ref Ext i, int l);
  [DllImport("kernel32", SetLastError = true)] public static extern bool QueryInformationJobObject(IntPtr j, int c, ref Ext i, int l, IntPtr r);
  [DllImport("kernel32", SetLastError = true)] public static extern bool AssignProcessToJobObject(IntPtr j, IntPtr p);
  static IntPtr job;
  public static bool Limit(IntPtr p, ulong bytes) { job = CreateJobObject(IntPtr.Zero, null); var e = new Ext(); e.basic.LimitFlags = 0x100; e.ProcessMemoryLimit = (UIntPtr)bytes; return SetInformationJobObject(job, 9, ref e, Marshal.SizeOf(e)) && AssignProcessToJobObject(job, p); }
  public static ulong Peak() { var e = new Ext(); QueryInformationJobObject(job, 9, ref e, Marshal.SizeOf(e), IntPtr.Zero); return (ulong)e.PeakProcess; }
}
'@
$p = Get-Process -Id $Id -ErrorAction Stop; $h = $p.Handle
if (-not [Job]::Limit($h, [uint64]$MiB * 1MB)) { Write-Output "FAILED $([Runtime.InteropServices.Marshal]::GetLastWin32Error())"; exit 1 }
Write-Output "LIMITED $Id to $MiB MiB"
$p.WaitForExit(); Write-Output "PEAK $([math]::Round([Job]::Peak()/1MB)) MiB exit $($p.ExitCode)"
