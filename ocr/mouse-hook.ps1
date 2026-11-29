# Mouse buttons as a hotkey (the card scanner): a low-level mouse hook that prints one line per press of the middle
# button or a side button, with the modifiers held: "Mouse3", "Ctrl+Mouse4", "Alt+Shift+Mouse5". It only watches:
# the click still goes to the game. Exits with the app (ParentPid). Keep this file ASCII (Windows PowerShell 5.1).
param([int]$ParentPid = 0)
$ErrorActionPreference = 'Stop'

Add-Type -TypeDefinition @"
using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Threading;

public static class RqcMouseHook {
  delegate IntPtr HookProc(int code, IntPtr wParam, IntPtr lParam);
  [DllImport("user32.dll", SetLastError = true)] static extern IntPtr SetWindowsHookEx(int idHook, HookProc fn, IntPtr hMod, uint threadId);
  [DllImport("user32.dll")] static extern IntPtr CallNextHookEx(IntPtr hhk, int code, IntPtr wParam, IntPtr lParam);
  [DllImport("user32.dll")] static extern int GetMessage(out MSG msg, IntPtr hWnd, uint min, uint max);
  [DllImport("user32.dll")] static extern short GetAsyncKeyState(int key);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern IntPtr GetModuleHandle(string name);
  [StructLayout(LayoutKind.Sequential)] struct POINT { public int x; public int y; }
  [StructLayout(LayoutKind.Sequential)] struct MSG { public IntPtr hwnd; public uint message; public IntPtr wParam; public IntPtr lParam; public uint time; public POINT pt; }
  [StructLayout(LayoutKind.Sequential)] struct MSLLHOOKSTRUCT { public POINT pt; public uint mouseData; public uint flags; public uint time; public IntPtr extra; }

  static HookProc keep;
  static IntPtr hook = IntPtr.Zero;
  static bool Down(int vk) { return (GetAsyncKeyState(vk) & 0x8000) != 0; }

  static IntPtr OnMouse(int code, IntPtr wParam, IntPtr lParam) {
    if (code >= 0) {
      int m = wParam.ToInt32();
      string b = null;
      if (m == 0x0207) b = "Mouse3";                       // WM_MBUTTONDOWN
      else if (m == 0x020B) {                              // WM_XBUTTONDOWN: XBUTTON1 = back (4), XBUTTON2 = forward (5)
        MSLLHOOKSTRUCT s = (MSLLHOOKSTRUCT)Marshal.PtrToStructure(lParam, typeof(MSLLHOOKSTRUCT));
        int x = (int)(s.mouseData >> 16);
        b = x == 1 ? "Mouse4" : x == 2 ? "Mouse5" : null;
      }
      if (b != null) {
        string mods = (Down(0x11) ? "Ctrl+" : "") + (Down(0x12) ? "Alt+" : "") + (Down(0x10) ? "Shift+" : "");
        Console.Out.WriteLine(mods + b);
        Console.Out.Flush();
      }
    }
    return CallNextHookEx(hook, code, wParam, lParam);
  }

  public static void Run(int parentPid) {
    if (parentPid > 0) {
      Thread watch = new Thread(delegate () { try { Process.GetProcessById(parentPid).WaitForExit(); } catch { } Environment.Exit(0); });
      watch.IsBackground = true;
      watch.Start();
    }
    keep = OnMouse;
    hook = SetWindowsHookEx(14, keep, GetModuleHandle(null), 0); // WH_MOUSE_LL
    if (hook == IntPtr.Zero) { Console.Out.WriteLine("error " + Marshal.GetLastWin32Error()); Console.Out.Flush(); return; }
    Console.Out.WriteLine("ready");
    Console.Out.Flush();
    MSG msg;
    while (GetMessage(out msg, IntPtr.Zero, 0, 0) > 0) { }
  }
}
"@

[RqcMouseHook]::Run($ParentPid)
