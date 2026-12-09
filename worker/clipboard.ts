/** How to put a PNG file on the OS clipboard, per platform. Pure, so it tests anywhere.
 *  The file path always travels as an argument or env var, never spliced into script text. */
export type ClipCommand = { cmd: string; args: string[]; env?: Record<string, string> }

const WINDOWS_SCRIPT = [
  'Add-Type -AssemblyName System.Windows.Forms, System.Drawing',
  '$bytes = [IO.File]::ReadAllBytes($env:ORCA_CLIP_FILE)',
  '$img = [Drawing.Image]::FromStream((New-Object IO.MemoryStream(,$bytes)))',
  '$data = New-Object Windows.Forms.DataObject',
  '$data.SetImage($img)', // a bitmap: what terminals and most apps paste
  "$data.SetData('PNG', $false, (New-Object IO.MemoryStream(,$bytes)))", // keeps transparency
  '[Windows.Forms.Clipboard]::SetDataObject($data, $true)' // $true: stays after we exit
].join('; ')

/** Candidates in order; the first that runs wins. */
export function clipboardCommands(platform: string, file: string): ClipCommand[] {
  if (platform === 'win32') {
    return [
      {
        cmd: 'powershell.exe',
        args: ['-NoProfile', '-NonInteractive', '-STA', '-Command', WINDOWS_SCRIPT],
        env: { ORCA_CLIP_FILE: file }
      }
    ]
  }
  if (platform === 'darwin') {
    return [
      {
        cmd: 'osascript',
        args: [
          '-e',
          'on run argv',
          '-e',
          'set the clipboard to (read (POSIX file (item 1 of argv)) as «class PNGf»)',
          '-e',
          'end run',
          file
        ]
      }
    ]
  }
  return [
    { cmd: 'sh', args: ['-c', 'wl-copy --type image/png < "$1"', 'sh', file] },
    { cmd: 'xclip', args: ['-selection', 'clipboard', '-t', 'image/png', '-i', file] }
  ]
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

export function isPng(bytes: Uint8Array): boolean {
  return bytes.length > 8 && PNG_SIGNATURE.every((b, i) => bytes[i] === b)
}

/** Upload ids become file names: allow only what can't escape the folder. */
export function isSafeId(id: unknown): id is string {
  return typeof id === 'string' && /^[a-z0-9-]{1,64}$/.test(id)
}
