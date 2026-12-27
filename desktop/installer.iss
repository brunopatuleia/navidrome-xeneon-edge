#ifndef AppVersion
  #define AppVersion "2.9.4"
#endif

[Setup]
AppId={{8E2D7F4A-4B1C-4C9E-9A3B-5D7F8E2A1B4C}
AppName=Navidrome Edge
AppVersion={#AppVersion}
AppPublisher=brunopatuleia
AppPublisherURL=https://github.com/brunopatuleia/navidrome-xeneon-edge
AppSupportURL=https://github.com/brunopatuleia/navidrome-xeneon-edge/issues
DefaultDirName={localappdata}\Programs\Navidrome Edge
DefaultGroupName=Navidrome Edge
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
OutputDir=..\dist
OutputBaseFilename=NavidromeEdge-Setup_{#AppVersion}
SetupIconFile=app.ico
UninstallDisplayIcon={app}\NavidromeEdge.exe
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
CloseApplications=force

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "Create a &desktop shortcut"; GroupDescription: "Additional shortcuts:"
Name: "autostart"; Description: "Start Navidrome Edge with &Windows"; GroupDescription: "Startup:"; Flags: unchecked

[Files]
Source: "..\dist\NavidromeEdge-Desktop\NavidromeEdge.exe"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{autoprograms}\Navidrome Edge"; Filename: "{app}\NavidromeEdge.exe"
Name: "{autodesktop}\Navidrome Edge"; Filename: "{app}\NavidromeEdge.exe"; Tasks: desktopicon

[Registry]
Root: HKCU; Subkey: "Software\Microsoft\Windows\CurrentVersion\Run"; ValueType: string; ValueName: "NavidromeEdge"; ValueData: """{app}\NavidromeEdge.exe"""; Flags: uninsdeletevalue; Tasks: autostart

[Run]
Filename: "{app}\NavidromeEdge.exe"; Description: "Launch Navidrome Edge"; Flags: nowait postinstall skipifsilent
